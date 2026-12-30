/**
 * @packageDocumentation
 *
 * 自分の 1 年間の活動をまとめて返す API（「今年の振り返り」ページ用）。
 *
 * @remarks
 * - 利用できる期間は {@link getYearReviewYear} が決める。期間外はエラーを返す。
 * - 集計は `i/year-review/start` で始まるジョブが行い、ここでは保存済みの結果を返すだけ。
 *   画面は集計中にこの API を繰り返し呼んで、終わったかどうかを確かめる。
 * - 本人だけが、公式クライアントからだけ呼べるようにしている（`secure`）。
 *
 * @internal
 */
import { In } from "typeorm";
import { toEmojiUrlMap } from "@/misc/emoji-url-map.js";
import { IdentifiableError } from "@/misc/identifiable-error.js";
import { populateEmojis } from "@/misc/populate-emojis.js";
import { decodeReaction } from "@/misc/reaction-lib.js";
import { getYearReviewYear } from "@/misc/year-review-period.js";
import type { User } from "@/models/entities/user.js";
import { Notes, Users } from "@/models/index.js";
import { isYearReviewProcessing } from "@/queue/index.js";
import { getSavedYearReview } from "@/services/year-review.js";
import define from "../../define.js";
import { ApiError } from "../../error.js";

/** 表示する「よく関わったユーザー」の人数 */
const USERS_LIMIT = 5;

export const meta = {
	tags: ["account"],
	requireCredential: true,
	secure: true,
	description: "自分の 1 年間の活動のまとめを返す。年末年始の期間だけ利用できる。",
	errors: {
		notAvailable: {
			message: "Year review is not available now.",
			code: "YEAR_REVIEW_NOT_AVAILABLE",
			id: "0d0c8a0e-6f0b-4a57-9a53-3f3c1c9e7b26",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {
		includeBots: {
			type: "boolean",
			default: false,
			description: "リアクションと、よく関わったユーザーの集計に bot を含めるかどうか",
		},
	},
	required: [],
} as const;

/**
 * ノートを表示用に組み立てる。
 *
 * @remarks
 * 集計を保存したあとに消されたり、見られなくなったりしたノートは null にする。
 *
 * @param noteId - ノートの id（null ならそのまま null を返す）
 * @param me - 見る人
 * @returns 組み立てたノート、または null
 */
async function packVisibleNote(noteId: string | null, me: User) {
	if (noteId == null) return null;
	try {
		return await Notes.pack(noteId, me, { detail: true });
	} catch (e: any) {
		const isGone =
			(e instanceof IdentifiableError &&
				e.id === "9725d0ce-ba28-4dde-95a7-2cbb2c15de24") ||
			e?.name === "EntityNotFoundError";
		if (isGone) return null;
		throw e;
	}
}

/**
 * 候補のうち、最初に見られるノートを返す。
 *
 * @param noteIds - ノートの id の候補
 * @param me - 見る人
 * @returns 組み立てたノート。見られるものが無ければ null
 */
async function packFirstVisibleNote(noteIds: string[], me: User) {
	for (const id of noteIds) {
		const note = await packVisibleNote(id, me);
		if (note != null) return note;
	}
	return null;
}

export default define(meta, paramDef, async (ps, me) => {
	const year = getYearReviewYear(new Date());
	if (year == null) throw new ApiError(meta.errors.notAvailable);

	// NB: 先に集計中かどうかを見る。逆にすると、間に集計が終わったとき「未集計」と返してしまう
	const processing = await isYearReviewProcessing(me.id, year);
	const saved = await getSavedYearReview(me.id, year);
	if (saved == null) return { year, processing, review: null };

	const { topNoteId, firstNoteId, withBots, withoutBots, ...base } = saved;
	const { exampleNoteIds, users, ...social } = ps.includeBots
		? withBots
		: withoutBots;
	const stats = { ...base, ...social };

	const reactionNames = [...stats.sentReactions, ...stats.receivedReactions]
		.map((x) => decodeReaction(x.reaction))
		.filter((x) => x.name != null)
		.map((x) => (x.host ? `${x.name}@${x.host}` : x.name!));

	const [topNote, firstNote, exampleNote, foundUsers, emojis] = await Promise.all([
		packVisibleNote(topNoteId, me),
		packVisibleNote(firstNoteId, me),
		packFirstVisibleNote(exampleNoteIds, me),
		users.length === 0
			? []
			: Users.findBy({
					id: In(users.map((x) => x.id)),
					isSuspended: false,
					isDeleted: false,
			  }),
		populateEmojis([...new Set(reactionNames)], null),
	]);

	const foundIds = new Set(foundUsers.map((x) => x.id));
	const topUsers = users
		.filter((x) => foundIds.has(x.id))
		.slice(0, USERS_LIMIT);
	const packedUsers = await Users.packMany(
		topUsers.map((x) => foundUsers.find((u) => u.id === x.id)!),
		me,
		{ detail: false },
	);

	return {
		year,
		processing,
		review: {
			year,
			...stats,
			topNote,
			firstNote,
			exampleNote,
			users: packedUsers.map((user, i) => ({
				user,
				replies: topUsers[i].replies,
				reactions: topUsers[i].reactions,
			})),
			reactionEmojis: toEmojiUrlMap(emojis),
		},
	};
});
