/**
 * @packageDocumentation
 *
 * 承認制のアカウント登録（登録申請）の処理をまとめる。
 *
 * @remarks
 * - 申請の流れ：フォーム送信（`emailUnverified`）→ 確認メールのリンク（`pending`）→ 承認・却下。
 *   運営がメッセージを送ると `awaitingReply` になり、申請者が返信すると `pending` に戻る。
 * - 承認するまでアカウントは作らない。承認・却下・取り下げでは `user_pending` の行ごと消す。
 * - ID を押さえるのはメール確認が済んだ申請（`pending` / `awaitingReply`）だけ。確認前の申請は押さえない
 *   （存在しないメールアドレスで申請するだけで ID を押さえられてしまうため）。
 * - 申請者はアカウントを持たないので、状況確認ページはメールのリンクに入れた鍵（`accessKey`）で開く。
 * - 審査する人（管理者・モデレーター）への知らせは既存の `app` 通知。申請者への知らせはメール。
 * - 呼び出し側（private の signup / signup-pending / signup-request、admin/signup-requests/*）は、
 *   ここが投げる {@link SignupRequestError} を API のエラーに変えて返す。
 *
 * @see plans/signup-approval-plan.md
 * @internal
 */
import { createHash } from "node:crypto";
import rndstr from "rndstr";
import { In, IsNull, LessThan, MoreThan, Not } from "typeorm";
import config from "@/config/index.js";
import { genId } from "@/misc/gen-id.js";
import { hashPassword } from "@/misc/password.js";
import {
	SignupRejections,
	SignupRequestMessages,
	UsedUsernames,
	UserPendings,
	UserProfiles,
	Users,
} from "@/models/index.js";
import type { User } from "@/models/entities/user.js";
import type { UserPending } from "@/models/entities/user-pending.js";
import { signup } from "@/server/api/common/signup.js";
import { createNotification } from "@/services/create-notification.js";
import { insertModerationLog } from "@/services/insert-moderation-log.js";
import Logger from "@/services/logger.js";
import {
	buildGuidanceEmail,
	escapeHtml,
	sendEmail,
	type GuidanceParagraph,
} from "@/services/send-email.js";
import { normalizeInvitationEmail } from "@/services/registration-ticket.js";

const logger = new Logger("signup-request");

// #region 定数

/** 却下したメールアドレスで再申請を受け付けない期間（ミリ秒） */
export const SIGNUP_REJECTION_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

/** 確認メールのリンクが開かれないまま、申請を消すまでの期間（ミリ秒） */
export const SIGNUP_UNVERIFIED_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** 自分を示す情報・メッセージの最大文字数（`user_pending` の列の長さに合わせる） */
export const SIGNUP_REQUEST_TEXT_MAX = 2048;

/** やりとりの 1 通の最大文字数（`signup_request_message.text` の長さに合わせる） */
export const SIGNUP_REQUEST_MESSAGE_MAX = 4096;

/** メール確認が済んで ID を押さえている状態 */
const RESERVING_STATUSES = ["pending", "awaitingReply"] as const;

// #endregion

// #region エラー

/**
 * 登録申請の処理で起きる、申請者・審査する人に伝えるべきエラー。
 *
 * @remarks
 * `code` は API のエラーコードとしてそのまま返す。`message` は画面にそのまま出せる日本語にする。
 *
 * @internal
 */
export class SignupRequestError extends Error {
	/**
	 * @param code - API のエラーコード
	 * @param message - 画面に出す説明
	 * @param extra - 画面で使う追加の情報（再申請できる日時など）
	 */
	constructor(
		public readonly code:
			| "NO_SUCH_REQUEST"
			| "USERNAME_TAKEN"
			| "EMAIL_UNAVAILABLE"
			| "EMAIL_REJECTED_RECENTLY"
			| "EMAIL_ALREADY_REQUESTED"
			| "TEXT_REQUIRED"
			| "INVALID_STATE"
			| "SIGNUP_FAILED",
		message: string,
		public readonly extra: Record<string, unknown> = {},
	) {
		super(message);
	}
}

// #endregion

// #region 判定

/**
 * メールアドレスを、却下の記録と照らし合わせる形（SHA-256）にする。
 *
 * @param email - メールアドレス（正規化前でもよい）
 * @returns 正規化したアドレスの SHA-256（16 進数）
 * @internal
 */
export function hashSignupEmail(email: string): string {
	return createHash("sha256")
		.update(normalizeInvitationEmail(email))
		.digest("hex");
}

/**
 * そのメールアドレスが、却下から 30 日以内かどうか。
 *
 * @param email - メールアドレス
 * @returns 再申請できるようになる日時。受け付けられるなら null
 * @internal
 */
export async function getSignupRejectionExpiry(
	email: string,
): Promise<Date | null> {
	const rejection = await SignupRejections.findOne({
		where: {
			emailHash: hashSignupEmail(email),
			expiresAt: MoreThan(new Date()),
		},
		order: { expiresAt: "DESC" },
	});
	return rejection?.expiresAt ?? null;
}

/**
 * その ID が、メール確認済みの登録申請で押さえられているか。
 *
 * @param username - ID（大文字小文字は区別しない）
 * @param excludeId - 判定から外す申請（自分自身の申請を確かめるとき）
 * @returns 押さえられていれば true
 * @internal
 */
export async function isUsernameReservedBySignupRequest(
	username: string,
	excludeId?: UserPending["id"],
): Promise<boolean> {
	const query = UserPendings.createQueryBuilder("pending")
		.where("LOWER(pending.username) = :username", {
			username: username.toLowerCase(),
		})
		.andWhere("pending.status IN (:...statuses)", {
			statuses: RESERVING_STATUSES,
		});
	if (excludeId) {
		query.andWhere("pending.id != :excludeId", { excludeId });
	}
	return (await query.getCount()) > 0;
}

/**
 * その ID でアカウントを作れるか（既存のユーザー・使用済み・予約語・申請中のどれでもないか）。
 *
 * @param username - ID
 * @param excludeId - 判定から外す申請
 * @returns 作れるなら true
 * @internal
 */
export async function isUsernameAvailableForSignupRequest(
	username: string,
	excludeId?: UserPending["id"],
): Promise<boolean> {
	const lower = username.toLowerCase();
	if (config.reservedUsernames?.includes(lower)) return false;

	const [exist, used, reserved] = await Promise.all([
		Users.countBy({ host: IsNull(), usernameLower: lower }),
		UsedUsernames.countBy({ username: lower }),
		isUsernameReservedBySignupRequest(username, excludeId),
	]);
	return exist === 0 && used === 0 && !reserved;
}

/**
 * 自分を示す情報・メッセージを整え、どちらか一方は入っているかを確かめる。
 *
 * @param selfIntroduction - 自分を示す情報
 * @param message - 運営へのメッセージ
 * @returns 前後の空白を取ったもの。空なら null
 * @throws {@link SignupRequestError} TEXT_REQUIRED: どちらも空のとき
 * @internal
 */
function normalizeRequestTexts(
	selfIntroduction: unknown,
	message: unknown,
): { selfIntroduction: string | null; message: string | null } {
	const clean = (v: unknown) =>
		typeof v === "string" && v.trim() !== ""
			? v.trim().slice(0, SIGNUP_REQUEST_TEXT_MAX)
			: null;
	const result = {
		selfIntroduction: clean(selfIntroduction),
		message: clean(message),
	};
	if (result.selfIntroduction == null && result.message == null) {
		throw new SignupRequestError(
			"TEXT_REQUIRED",
			"「自分を示す情報」か「運営へのメッセージ」のどちらかを入力してください。",
		);
	}
	return result;
}

// #endregion

// #region 申請者の操作

/**
 * 登録申請のフォームを受け取り、確認メールを送る。
 *
 * @param opts - フォームの内容と送信元の IP
 * @returns なし
 * @throws {@link SignupRequestError} 入力やメールアドレスが受け付けられないとき
 *
 * @remarks
 * - ここでは ID を押さえない。確認メールのリンクが開かれたとき（{@link verifySignupRequest}）に確かめる。
 * - 同じメールアドレスで確認前の申請が残っていたら、それを消して作り直す（確認メールの再送の代わり）。
 * - 同じメールアドレスで確認済みの申請（審査中）があれば受け付けない。
 *
 * @internal
 */
export async function createSignupRequest(opts: {
	username: string;
	password: string;
	email: string;
	selfIntroduction: unknown;
	message: unknown;
	ip: string | null;
}): Promise<void> {
	const email = normalizeInvitationEmail(opts.email);
	const texts = normalizeRequestTexts(opts.selfIntroduction, opts.message);

	const rejectedUntil = await getSignupRejectionExpiry(email);
	if (rejectedUntil) {
		throw new SignupRequestError(
			"EMAIL_REJECTED_RECENTLY",
			`このメールアドレスでは、${formatJstDate(rejectedUntil)} まで申請できません。`,
			{ until: rejectedUntil.toISOString() },
		);
	}

	const inReview = await UserPendings.countBy({
		email,
		status: In([...RESERVING_STATUSES]),
	});
	if (inReview > 0) {
		throw new SignupRequestError(
			"EMAIL_ALREADY_REQUESTED",
			"このメールアドレスの申請は、すでに審査中です。結果をお待ちください。",
		);
	}

	// 確認前の古い申請は作り直す
	await UserPendings.delete({ email, status: "emailUnverified" });

	const code = rndstr("a-z0-9", 16);
	await UserPendings.insert({
		id: genId(),
		createdAt: new Date(),
		code,
		email,
		username: opts.username,
		password: await hashPassword(opts.password),
		status: "emailUnverified",
		selfIntroduction: texts.selfIntroduction,
		message: texts.message,
		ip: opts.ip,
	});

	const mail = await buildGuidanceEmail({
		subjectBody: "登録申請のメールアドレス確認",
		greeting: "plain",
		paragraphs: [
			"{serverName}への登録申請を受け取りました。",
			"下記のリンクを開いてメールアドレスを確認すると、申請が送信されます。",
			{ url: `${config.url}/signup-complete/${code}` },
			"このリンクは 7 日間有効です。開かないまま 7 日たつと、申請は取り消されます。",
			"心当たりがない場合は、このメールを破棄してください。",
		],
	});
	sendEmail(email, mail.subject, mail.html, mail.text);
}

/**
 * 確認メールのリンクが開かれたとき、申請を審査待ちにする。
 *
 * @param code - 確認メールのリンクに入れた鍵
 * @param newUsername - ID を入れ直したときの新しい ID
 * @returns 状況確認ページの鍵
 * @throws {@link SignupRequestError} NO_SUCH_REQUEST: リンクが古い・すでに使われた
 * @throws {@link SignupRequestError} USERNAME_TAKEN: 希望の ID がもう使えない（`newUsername` で入れ直してもらう）
 *
 * @remarks
 * すでに審査待ちのとき（リンクを 2 回開いた）は、何もせず同じ鍵を返す。
 *
 * @internal
 */
export async function verifySignupRequest(
	code: string,
	newUsername?: string,
): Promise<{ accessKey: string; username: string }> {
	const pending = await UserPendings.findOneBy({
		code,
		status: Not(IsNull()),
	});
	if (pending == null) {
		throw new SignupRequestError(
			"NO_SUCH_REQUEST",
			"このリンクは使えません。期限が切れたか、すでに取り消された申請です。",
		);
	}

	if (pending.status !== "emailUnverified") {
		return { accessKey: pending.accessKey!, username: pending.username };
	}

	const username = newUsername ?? pending.username;
	if (!(await isUsernameAvailableForSignupRequest(username, pending.id))) {
		throw new SignupRequestError(
			"USERNAME_TAKEN",
			`ID「${username}」は、ほかの人が先に使い始めたため使えません。別の ID を入力してください。`,
			{ username },
		);
	}

	const accessKey = rndstr("a-zA-Z0-9", 48);
	const now = new Date();
	// 同時に 2 回開かれても二重に審査待ちにしないよう、状態を条件にして更新する
	const result = await UserPendings.update(
		{ id: pending.id, status: "emailUnverified" },
		{ status: "pending", username, accessKey, submittedAt: now },
	);
	if (!result.affected) {
		const latest = await UserPendings.findOneByOrFail({ id: pending.id });
		return { accessKey: latest.accessKey!, username: latest.username };
	}

	const mail = await buildGuidanceEmail({
		subjectBody: "登録申請を受け付けました",
		greeting: "plain",
		paragraphs: [
			"登録申請を受け付けました。審査の結果は、このメールアドレスにお知らせします。",
			"申請の状況は、下記のページで確認できます。このリンクはほかの人に教えないでください。",
			{ url: statusPageUrl(accessKey) },
		],
	});
	sendEmail(pending.email, mail.subject, mail.html, mail.text);

	notifyModerators(
		"登録申請が届きました",
		`@${username} さんから登録申請が届きました。管理 > 登録申請 から審査してください。`,
	);

	return { accessKey, username };
}

/**
 * 状況確認ページの鍵から、申請とやりとりを読む。
 *
 * @param accessKey - 状況確認ページの鍵
 * @returns 申請とやりとり（古い順）
 * @throws {@link SignupRequestError} NO_SUCH_REQUEST: 鍵が違う・申請がもうない
 * @internal
 */
export async function getSignupRequestByAccessKey(accessKey: string) {
	const pending = await findByAccessKey(accessKey);
	const messages = await SignupRequestMessages.find({
		where: { userPendingId: pending.id },
		order: { createdAt: "ASC" },
	});
	return {
		status: pending.status,
		username: pending.username,
		email: pending.email,
		selfIntroduction: pending.selfIntroduction,
		message: pending.message,
		submittedAt: pending.submittedAt?.toISOString() ?? null,
		messages: messages.map((m) => ({
			id: m.id,
			createdAt: m.createdAt.toISOString(),
			sender: m.sender,
			text: m.text,
		})),
	};
}

/**
 * 申請者が、運営からのメッセージに返信する。
 *
 * @param accessKey - 状況確認ページの鍵
 * @param text - 返信の本文
 * @returns なし
 * @throws {@link SignupRequestError} INVALID_STATE: 返信待ちでないとき
 *
 * @remarks
 * 返信すると審査待ちに戻し、審査する人に通知する。申請内容そのものは直せない（D16）。
 *
 * @internal
 */
export async function replySignupRequest(
	accessKey: string,
	text: unknown,
): Promise<void> {
	const pending = await findByAccessKey(accessKey);
	if (pending.status !== "awaitingReply") {
		throw new SignupRequestError(
			"INVALID_STATE",
			"いまは返信を受け付けていません。運営からのメッセージが届いたときに返信できます。",
		);
	}
	const body = requireMessageText(text);

	await SignupRequestMessages.insert({
		id: genId(),
		createdAt: new Date(),
		userPendingId: pending.id,
		sender: "applicant",
		moderatorId: null,
		text: body,
	});
	await UserPendings.update({ id: pending.id }, { status: "pending" });

	notifyModerators(
		"登録申請に返信がありました",
		`@${pending.username} さんの登録申請に返信がありました。管理 > 登録申請 から確認してください。`,
	);
}

/**
 * 申請者が申請を取り下げる。
 *
 * @param accessKey - 状況確認ページの鍵
 * @returns なし
 * @internal
 */
export async function withdrawSignupRequest(accessKey: string): Promise<void> {
	const pending = await findByAccessKey(accessKey);
	await UserPendings.delete({ id: pending.id });
}

// #endregion

// #region 審査する人の操作

/**
 * 審査する人向けに、審査中の申請を一覧する。
 *
 * @returns 審査待ち・返信待ちの申請（申請の古い順）と、それぞれのやりとり
 * @internal
 */
export async function listSignupRequestsForModerators() {
	const pendings = await UserPendings.find({
		where: { status: In([...RESERVING_STATUSES]) },
		order: { submittedAt: "ASC" },
	});
	const messages =
		pendings.length === 0
			? []
			: await SignupRequestMessages.find({
					where: { userPendingId: In(pendings.map((p) => p.id)) },
					order: { createdAt: "ASC" },
			  });
	const moderatorIds = [
		...new Set(messages.map((m) => m.moderatorId).filter((id) => id != null)),
	] as string[];
	const moderators =
		moderatorIds.length === 0
			? []
			: await Users.find({
					where: { id: In(moderatorIds) },
					select: ["id", "username"],
			  });
	const moderatorName = new Map(moderators.map((u) => [u.id, u.username]));

	return pendings.map((p) => ({
		id: p.id,
		status: p.status,
		username: p.username,
		emailDomain: p.email.split("@")[1] ?? "",
		ip: p.ip,
		selfIntroduction: p.selfIntroduction,
		message: p.message,
		createdAt: p.createdAt.toISOString(),
		submittedAt: p.submittedAt?.toISOString() ?? null,
		messages: messages
			.filter((m) => m.userPendingId === p.id)
			.map((m) => ({
				id: m.id,
				createdAt: m.createdAt.toISOString(),
				sender: m.sender,
				moderatorUsername: m.moderatorId
					? moderatorName.get(m.moderatorId) ?? null
					: null,
				text: m.text,
			})),
	}));
}

/**
 * 申請を承認し、申請時の情報でアカウントを作る。
 *
 * @param id - 申請の ID
 * @param moderator - 承認した管理者・モデレーター
 * @returns 作ったアカウントの ID
 * @throws {@link SignupRequestError} USERNAME_TAKEN / SIGNUP_FAILED: アカウントを作れなかったとき（申請は残す）
 * @internal
 */
export async function approveSignupRequest(
	id: UserPending["id"],
	moderator: { id: User["id"] },
): Promise<{ userId: User["id"] }> {
	const pending = await findReviewable(id);

	if (!(await isUsernameAvailableForSignupRequest(pending.username, pending.id))) {
		throw new SignupRequestError(
			"USERNAME_TAKEN",
			`ID「${pending.username}」はもう使われています。メッセージで申請者に伝え、取り下げて出し直してもらってください。`,
		);
	}

	let account: User;
	try {
		({ account } = await signup({
			username: pending.username,
			passwordHash: pending.password,
			inviteUserId: pending.inviteUserId,
		}));
	} catch (err) {
		logger.warn(`Failed to create account for signup request ${id}: ${err}`);
		throw new SignupRequestError(
			"SIGNUP_FAILED",
			`アカウントを作れませんでした: ${err instanceof Error ? err.message : String(err)}`,
		);
	}

	await UserProfiles.update(
		{ userId: account.id },
		{ email: pending.email, emailVerified: true, emailVerifyCode: null },
	);
	await UserPendings.delete({ id: pending.id });

	await insertModerationLog(moderator, "approveSignupRequest", {
		userId: account.id,
		username: pending.username,
	});

	const mail = await buildGuidanceEmail({
		subjectBody: "登録申請が承認されました",
		recipientUsername: pending.username,
		greeting: "plain",
		paragraphs: [
			"登録申請が承認され、アカウントが作成されました。",
			"下記のページから、申請時に設定した ID とパスワードでログインしてください。",
			{ url: `${config.url}/` },
			"ログインできないなどの問題がありましたら、このメールに返信してください。",
		],
	});
	sendEmail(pending.email, mail.subject, mail.html, mail.text);

	return { userId: account.id };
}

/**
 * 申請を却下する。申請を消し、メールアドレスを 30 日間記録する。
 *
 * @param id - 申請の ID
 * @param moderator - 却下した管理者・モデレーター
 * @param reason - 申請者に伝える理由。空ならメールに理由を書かない（D18）
 * @returns なし
 * @internal
 */
export async function rejectSignupRequest(
	id: UserPending["id"],
	moderator: { id: User["id"] },
	reason: string | null | undefined,
): Promise<void> {
	const pending = await findReviewable(id);
	const trimmedReason = reason?.trim() ? reason.trim() : null;
	const now = new Date();
	const expiresAt = new Date(now.getTime() + SIGNUP_REJECTION_COOLDOWN_MS);

	await SignupRejections.insert({
		id: genId(),
		createdAt: now,
		emailHash: hashSignupEmail(pending.email),
		expiresAt,
	});
	await UserPendings.delete({ id: pending.id });

	await insertModerationLog(moderator, "rejectSignupRequest", {
		username: pending.username,
		emailDomain: pending.email.split("@")[1] ?? "",
		reason: trimmedReason,
	});

	const mail = await buildGuidanceEmail({
		subjectBody: "登録申請の審査結果",
		greeting: "plain",
		closing: null,
		paragraphs: [
			"審査の結果、今回の登録申請は承認されませんでした。",
			...(trimmedReason
				? [multilineParagraph(`理由：\n${trimmedReason}`)]
				: []),
			"申請の内容は削除しました。",
			`同じメールアドレスでの再申請は、${formatJstDate(expiresAt)} 以降に受け付けます。`,
		],
	});
	sendEmail(pending.email, mail.subject, mail.html, mail.text);
}

/**
 * 審査する人が申請者にメッセージを送り、返信待ちにする。
 *
 * @param id - 申請の ID
 * @param moderator - 送った管理者・モデレーター
 * @param text - メッセージ（決まった依頼文は用意しない。D23）
 * @returns なし
 * @internal
 */
export async function sendSignupRequestMessage(
	id: UserPending["id"],
	moderator: { id: User["id"] },
	text: unknown,
): Promise<void> {
	const pending = await findReviewable(id);
	const body = requireMessageText(text);

	await SignupRequestMessages.insert({
		id: genId(),
		createdAt: new Date(),
		userPendingId: pending.id,
		sender: "moderator",
		moderatorId: moderator.id,
		text: body,
	});
	await UserPendings.update({ id: pending.id }, { status: "awaitingReply" });

	await insertModerationLog(moderator, "messageSignupRequest", {
		username: pending.username,
	});

	const mail = await buildGuidanceEmail({
		subjectBody: "登録申請について運営からメッセージが届いています",
		greeting: "plain",
		paragraphs: [
			"登録申請について、運営からメッセージが届いています。",
			multilineParagraph(`――――――――――\n${body}\n――――――――――`),
			"下記のページから返信してください。返信をいただくまで、審査は止まったままになります。",
			"このリンクはほかの人に教えないでください。",
			{ url: statusPageUrl(pending.accessKey!) },
		],
	});
	sendEmail(pending.email, mail.subject, mail.html, mail.text);
}

// #endregion

// #region 掃除

/**
 * 期限の切れた確認前の申請と、却下の記録を消す（定期ジョブ clean から呼ぶ）。
 *
 * @returns なし
 * @internal
 */
export async function cleanExpiredSignupRequests(): Promise<void> {
	await UserPendings.delete({
		status: "emailUnverified",
		createdAt: LessThan(new Date(Date.now() - SIGNUP_UNVERIFIED_TTL_MS)),
	});
	await SignupRejections.delete({ expiresAt: LessThan(new Date()) });
}

// #endregion

// #region 非公開ヘルパー

/**
 * 状況確認ページの URL。
 *
 * @param accessKey - 状況確認ページの鍵
 * @returns URL
 */
function statusPageUrl(accessKey: string): string {
	return `${config.url}/signup-request/${accessKey}`;
}

/**
 * 鍵から、メール確認済みの申請を探す。
 *
 * @param accessKey - 状況確認ページの鍵
 * @returns 申請
 * @throws {@link SignupRequestError} NO_SUCH_REQUEST
 */
async function findByAccessKey(accessKey: unknown): Promise<UserPending> {
	const pending =
		typeof accessKey === "string" && accessKey !== ""
			? await UserPendings.findOneBy({
					accessKey,
					status: In([...RESERVING_STATUSES]),
			  })
			: null;
	if (pending == null) {
		throw new SignupRequestError(
			"NO_SUCH_REQUEST",
			"申請が見つかりません。承認・却下・取り下げが済んだ申請は表示できません。",
		);
	}
	return pending;
}

/**
 * 審査できる（メール確認済みの）申請を ID で探す。
 *
 * @param id - 申請の ID
 * @returns 申請
 * @throws {@link SignupRequestError} NO_SUCH_REQUEST
 */
async function findReviewable(id: UserPending["id"]): Promise<UserPending> {
	const pending = await UserPendings.findOneBy({
		id,
		status: In([...RESERVING_STATUSES]),
	});
	if (pending == null) {
		throw new SignupRequestError(
			"NO_SUCH_REQUEST",
			"申請が見つかりません。ほかの人がすでに審査したか、取り下げられた可能性があります。",
		);
	}
	return pending;
}

/**
 * やりとりの本文を確かめる。
 *
 * @param text - 本文
 * @returns 前後の空白を取った本文
 * @throws {@link SignupRequestError} TEXT_REQUIRED: 空のとき
 */
function requireMessageText(text: unknown): string {
	if (typeof text !== "string" || text.trim() === "") {
		throw new SignupRequestError("TEXT_REQUIRED", "本文を入力してください。");
	}
	return text.trim().slice(0, SIGNUP_REQUEST_MESSAGE_MAX);
}

/**
 * 改行を含む文を、メールの 1 段落にする（HTML では改行を `<br>` にする）。
 *
 * @param text - 文（審査する人や申請者が書いたものを含む）
 * @returns buildGuidanceEmail に渡せる段落
 *
 * @remarks
 * 文字列のまま渡すと HTML では改行が消えるため、この形にする。`{serverName}` は置き換わらない。
 */
function multilineParagraph(text: string): GuidanceParagraph {
	return { html: escapeHtml(text).replace(/\n/g, "<br>"), text };
}

/**
 * 日付を日本時間の「2026年12月4日」の形にする（メール・エラー文用）。
 *
 * @param date - 日時
 * @returns 日付の文字列
 */
function formatJstDate(date: Date): string {
	return new Intl.DateTimeFormat("ja-JP", {
		timeZone: "Asia/Tokyo",
		year: "numeric",
		month: "long",
		day: "numeric",
	}).format(date);
}

/**
 * 管理者・モデレーター全員に `app` 通知を送る（D8）。
 *
 * @param header - 通知の見出し
 * @param body - 通知の本文
 *
 * @remarks
 * - 申請者はアカウントを持たないので、通知した人（notifierId）は空。押してもその申請は開かないため、
 *   本文に開く場所（管理 > 登録申請）を書く。
 * - API を待たせないよう、裏で送る。
 */
function notifyModerators(header: string, body: string): void {
	setImmediate(async () => {
		try {
			const moderators = await Users.find({
				where: [
					{ isAdmin: true, host: IsNull() },
					{ isModerator: true, host: IsNull() },
				],
				select: ["id"],
			});
			for (const moderator of moderators) {
				await createNotification(moderator.id, "app", {
					customHeader: header,
					customBody: body,
				});
			}
		} catch (err) {
			logger.warn(`Failed to notify moderators of signup request: ${err}`);
		}
	});
}

// #endregion
