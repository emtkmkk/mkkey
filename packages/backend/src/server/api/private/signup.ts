/**
 * @packageDocumentation
 *
 * サインアップ API（招待コード検証・メール確認待ち作成・即時登録）。
 *
 * @remarks
 * - メール指定招待: メール必須登録ON時のみ有効。有効期限なし・確認メールなしで即時登録。
 * - 通常招待: 従来どおり（24時間・メール必須時は確認メールフロー）。
 * - 承認制（`registrationMode === "approval"`）で招待コードがないときは、登録申請として受け取り、
 *   確認メールを送る（アカウントは作らない）。処理は services/signup-request にまとめてある。
 * - 登録申請で押さえられている ID は、招待や誰でも登録からも使えない。
 *
 * @internal
 */
import type Koa from "koa";
import rndstr from "rndstr";
import { fetchMeta } from "@/misc/fetch-meta.js";
import { verifyHcaptcha, verifyRecaptcha } from "@/misc/captcha.js";
import { Users, RegistrationTickets, UserPendings, UserProfiles } from "@/models/index.js";
import { signup } from "../common/signup.js";
import config from "@/config/index.js";
import { buildGuidanceEmail, sendEmail } from "@/services/send-email.js";
import { genId } from "@/misc/gen-id.js";
import { validateEmailForAccount } from "@/services/validate-email-for-account.js";
import { EMAIL_DOMAIN_BLOCKED_ERROR } from "@/misc/blocked-email-domain.js";
import { hashPassword } from "@/misc/password.js";
import type { RegistrationTicket } from "@/models/entities/registration-tickets.js";
import { getIpHash } from "@/misc/get-ip-hash.js";
import { limiter } from "../limiter.js";
import {
	createSignupRequest,
	isUsernameReservedBySignupRequest,
	SignupRequestError,
} from "@/services/signup-request.js";
import {
	emailMatchesRegistrationTicket,
	isEmailBoundRegistrationTicket,
	isRegistrationTicketExpired,
	normalizeInvitationEmail,
} from "@/services/registration-ticket.js";

/** サインアップ API のエラーコード: 招待コード向けメールと入力が不一致 */
export const SIGNUP_ERROR_INVITATION_EMAIL_MISMATCH = {
	message:
		"この招待コードは、発行時に指定されたメールアドレスでのみ利用できます。別のメールアドレスでは登録できません。",
	code: "INVITATION_EMAIL_MISMATCH",
	id: "d4e5f6a7-b8c9-0123-def4-567890abcdef",
} as const;

/** サインアップ API のエラーコード: 登録前の確認項目に同意していない */
export const SIGNUP_ERROR_CONFIRM_ITEMS_NOT_AGREED = {
	message: "登録前の確認項目に、すべてチェックしてください。",
	code: "CONFIRM_ITEMS_NOT_AGREED",
	id: "4b1e2a6c-6f0d-4c39-9a51-7d2f3c8e9b10",
} as const;

/** サインアップ API のエラーコード: ID が登録申請で押さえられている */
export const SIGNUP_ERROR_USERNAME_RESERVED = {
	message: "この ID は、ほかの人が登録申請中のため使えません。",
	code: "USERNAME_RESERVED",
	id: "8c0d7a52-2e4b-4f61-b3a9-5e6f1d2c7a84",
} as const;

/** サインアップ API のエラーコード: 登録申請の送りすぎ */
export const SIGNUP_ERROR_TOO_MANY_REQUESTS = {
	message: "申請の送信が多すぎます。しばらくしてからもう一度お試しください。",
	code: "TOO_MANY_SIGNUP_REQUESTS",
	id: "e3a9c1f4-7b2d-4e58-8a06-9c4b5d3e2f71",
} as const;

/** サインアップ API のエラーコード: このメールアドレスは使えない */
export const SIGNUP_ERROR_EMAIL_UNAVAILABLE = {
	message:
		"このメールアドレスは使えません。すでに使われているか、受け付けていない種類のアドレスです。",
	code: "EMAIL_UNAVAILABLE",
	id: "1f6b8d3a-5c2e-4a97-b0d4-3e7a9c6f1b25",
} as const;

/** サインアップ API のエラーコード: ID かパスワードの形が正しくない */
export const SIGNUP_ERROR_INVALID_PARAM = {
	message: "ID かパスワードの形が正しくありません。",
	code: "INVALID_PARAM",
	id: "6a2c9e1d-0b4f-4d73-8e5a-2f1c7b9d3e06",
} as const;

/** 登録申請の確認メールの送信回数の上限（同じ IP から 1 時間に） */
const SIGNUP_REQUEST_LIMIT = {
	key: "signup-request",
	duration: 60 * 60 * 1000,
	max: 5,
};

/**
 * 承認制の登録申請を受け取る（アカウントは作らず、確認メールを送る）。
 *
 * @param ctx - Koa コンテキスト
 * @param body - フォームの値
 * @param username - 希望 ID
 * @param password - パスワード
 * @param emailAddress - メールアドレス
 *
 * @remarks
 * - 送信回数の上限は、同じ IP から 1 時間に 5 回（確認メールの送りすぎを防ぐ）。
 * - ID の空きはここでは確かめない（メール確認のときに確かめる。services/signup-request 参照）。
 *   ただし画面では入力中に空きを確かめているので、ふつうは取られていない ID で申請される。
 *
 * @internal
 */
async function handleSignupRequest(
	ctx: Koa.Context,
	body: Record<string, unknown>,
	username: string,
	password: unknown,
	emailAddress: unknown,
): Promise<void> {
	if (
		!Users.validateLocalUsername(username) ||
		typeof password !== "string" ||
		!Users.validatePassword(password) ||
		typeof emailAddress !== "string"
	) {
		respondSignupError(ctx, SIGNUP_ERROR_INVALID_PARAM);
		return;
	}

	try {
		await limiter(SIGNUP_REQUEST_LIMIT, getIpHash(ctx.ip));
	} catch {
		ctx.status = 429;
		ctx.body = { error: SIGNUP_ERROR_TOO_MANY_REQUESTS };
		return;
	}

	const { available, reason } = await validateEmailForAccount(
		normalizeInvitationEmail(emailAddress),
	);
	if (!available) {
		respondSignupError(
			ctx,
			reason === "blockedDomain"
				? EMAIL_DOMAIN_BLOCKED_ERROR
				: SIGNUP_ERROR_EMAIL_UNAVAILABLE,
		);
		return;
	}

	try {
		await createSignupRequest({
			username,
			password,
			email: emailAddress,
			selfIntroduction: body["selfIntroduction"],
			message: body["message"],
			ip: ctx.ip ?? null,
		});
	} catch (err) {
		if (err instanceof SignupRequestError) {
			respondSignupError(ctx, {
				code: err.code,
				message: err.message,
				id: "signup-request",
			});
			return;
		}
		throw err;
	}

	// 確認メールを送った（アカウントはまだない）
	ctx.status = 204;
}

/**
 * サインアップ API 用のエラーレスポンスを返す
 *
 * @param ctx - Koa コンテキスト
 * @param error - code / message / id を含むエラー定義
 * @internal
 */
function respondSignupError(
	ctx: Koa.Context,
	error: { message: string; code: string; id: string },
): void {
	ctx.status = 400;
	ctx.body = { error };
}

export default async (ctx: Koa.Context) => {
	// koa の型では body が unknown のため、フォーム値として扱えるようにする
	const body = ctx.request.body as Record<string, string>;

	const instance = await fetchMeta(true);

	// Verify *Captcha
	// ただしテスト時はこの機構は障害となるため無効にする
	if (process.env.NODE_ENV !== "test") {
		if (instance.enableHcaptcha && instance.hcaptchaSecretKey) {
			await verifyHcaptcha(
				instance.hcaptchaSecretKey,
				body["hcaptcha-response"],
			).catch((e) => {
				ctx.throw(400, e);
			});
		}

		if (instance.enableRecaptcha && instance.recaptchaSecretKey) {
			await verifyRecaptcha(
				instance.recaptchaSecretKey,
				body["g-recaptcha-response"],
			).catch((e) => {
				ctx.throw(400, e);
			});
		}
	}

	const username = body["username"];
	const password = body["password"];
	const host: string | null =
		process.env.NODE_ENV === "test" ? body["host"] || null : null;
	const invitationCode = body["invitationCode"];
	const emailAddress = body["emailAddress"];
	let ticketUserId: string | undefined = undefined;
	let emailBoundTicket: RegistrationTicket | null = null;

	if (
		typeof username !== "string" ||
		config.reservedUsernames?.includes(username.toLowerCase())
	) {
		ctx.status = 400;
		return;
	}

	// 登録前の確認項目（サーバールールなど）がある場合、画面ですべてにチェックしたことを確かめる
	if (
		instance.signupConfirmItems.length > 0 &&
		// JSON で送られてくるので真偽値で届く（フォームの値の型には含まれていないため unknown で読む）
		(body as Record<string, unknown>)["confirmItemsAgreed"] !== true
	) {
		respondSignupError(ctx, SIGNUP_ERROR_CONFIRM_ITEMS_NOT_AGREED);
		return;
	}

	// #region 承認制の登録申請（招待コードなし）
	if (
		instance.registrationMode === "approval" &&
		(invitationCode == null || invitationCode === "")
	) {
		await handleSignupRequest(ctx, body, username, password, emailAddress);
		return;
	}
	// #endregion

	// 登録申請で押さえられている ID は、招待や誰でも登録からも使えない
	if (await isUsernameReservedBySignupRequest(username)) {
		respondSignupError(ctx, SIGNUP_ERROR_USERNAME_RESERVED);
		return;
	}

	if (instance.disableRegistration) {
		if (invitationCode == null || typeof invitationCode !== "string") {
			ctx.status = 400;
			return;
		}

		const ticket = await RegistrationTickets.findOneBy({
			code: invitationCode,
		});

		if (ticket == null) {
			ctx.status = 400;
			return;
		}

		// 通常招待のみ24時間で失効（メール指定招待は期限なし）
		if (isRegistrationTicketExpired(ticket)) {
			await RegistrationTickets.delete(ticket.id);
			ctx.status = 400;
			return;
		}

		if (isEmailBoundRegistrationTicket(ticket)) {
			// メール必須登録がOFFのときはメール指定招待を無効化
			if (!instance.emailRequiredForSignup) {
				ctx.status = 400;
				return;
			}
			if (emailAddress == null || typeof emailAddress !== "string") {
				ctx.status = 400;
				return;
			}
			if (!emailMatchesRegistrationTicket(ticket, emailAddress)) {
				respondSignupError(ctx, SIGNUP_ERROR_INVITATION_EMAIL_MISMATCH);
				return;
			}
			emailBoundTicket = ticket;
		}

		ticketUserId = ticket.inviteUserId;
	}

	// メール指定招待: 確認メールを送らず即時登録
	if (emailBoundTicket != null) {
		const normalizedEmail = normalizeInvitationEmail(emailAddress);

		const { available, reason } = await validateEmailForAccount(normalizedEmail);
		if (!available) {
			respondSignupError(
				ctx,
				reason === "blockedDomain"
					? EMAIL_DOMAIN_BLOCKED_ERROR
					: SIGNUP_ERROR_EMAIL_UNAVAILABLE,
			);
			return;
		}

		try {
			const { account, secret } = await signup({
				username,
				password,
				host,
				inviteUserId: ticketUserId,
			});

			await UserProfiles.update(
				{ userId: account.id },
				{
					email: normalizedEmail,
					emailVerified: true,
					emailVerifyCode: null,
				},
			);

			// 登録成功時にチケットを削除（1回限り）
			await RegistrationTickets.delete(emailBoundTicket.id);

			const res = await Users.pack(account, account, {
				detail: true,
				includeSecrets: true,
			});

			(res as any).token = secret;

			ctx.body = res;
		} catch (e) {
			// catch の変数は unknown。ctx.throw には従来どおりそのまま渡す（Error 以外でも挙動は変えない）
			ctx.throw(400, e as Error);
		}
		return;
	}

	if (instance.emailRequiredForSignup) {
		if (emailAddress == null || typeof emailAddress !== "string") {
			ctx.status = 400;
			return;
		}

		const { available, reason } = await validateEmailForAccount(
			normalizeInvitationEmail(emailAddress),
		);
		if (!available) {
			respondSignupError(
				ctx,
				reason === "blockedDomain"
					? EMAIL_DOMAIN_BLOCKED_ERROR
					: SIGNUP_ERROR_EMAIL_UNAVAILABLE,
			);
			return;
		}
	}

	if (instance.emailRequiredForSignup) {
		const code = rndstr("a-z0-9", 16);

		// Generate hash of password
		const hash = await hashPassword(password);

		await UserPendings.insert({
			id: genId(),
			createdAt: new Date(),
			code,
			email: normalizeInvitationEmail(emailAddress),
			username: username,
			password: hash,
			inviteUserId: ticketUserId,
		});

		const link = `${config.url}/signup-complete/${code}`;

		const mail = await buildGuidanceEmail({
			subjectBody: "メールアドレス確認のご案内",
			recipientUsername: username,
			greeting: "plain",
			paragraphs: [
				"このたびは{serverName}にご登録いただき、誠にありがとうございます。",
				"以下のリンクにアクセスしていただきますと、ご登録が完了いたします。",
				{ url: link },
				"本メールにお心当たりのない場合は、お手数ですが本メールを破棄していただきますようお願いいたします。",
			],
		});
		sendEmail(emailAddress, mail.subject, mail.html, mail.text);

		ctx.status = 204;
	} else {
		try {
			const { account, secret } = await signup({
				username,
				password,
				host,
				inviteUserId: ticketUserId,
			});

			const res = await Users.pack(account, account, {
				detail: true,
				includeSecrets: true,
			});

			(res as any).token = secret;

			ctx.body = res;
		} catch (e) {
			// catch の変数は unknown。ctx.throw には従来どおりそのまま渡す（Error 以外でも挙動は変えない）
			ctx.throw(400, e as Error);
		}
	}
};
