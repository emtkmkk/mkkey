/**
 * @packageDocumentation
 *
 * 「今年の振り返り」のための、ユーザー 1 人の 1 年分の集計。
 *
 * @remarks
 * - 投稿が多い人（年 4 万件ほど）では、初回にディスクから読むだけで 20 秒以上かかる。そのため
 *   1 年分のノートを読むのは 1 回だけにし（`WITH ... MATERIALIZED`）、結果を Redis に保存する。
 * - 保存するのは件数と id だけにする。ノートやユーザーの中身は、見るたびに最新の状態と権限で組み立てる。
 * - 集計用の接続（{@link getStatsDataSource}）を使い、通常の API の接続を塞がないようにする。
 *
 * @internal
 */
import { getStatsDataSource } from "@/db/postgre.js";
import { redisClient } from "@/db/redis.js";
import { decodeReaction, getFallbackReaction } from "@/misc/reaction-lib.js";
import {
	mergeInteractions,
	type UserCount,
	type UserInteraction,
} from "@/misc/year-review-interactions.js";
import { getYearRange } from "@/misc/year-review-period.js";
import { notesChart } from "@/services/chart/index.js";

/** 集計結果を Redis に残す秒数。作れる期間を過ぎても見られるよう、次の期間が始まるころまで残す */
const REDIS_TTL_SEC = 365 * 24 * 60 * 60;

/** 上位のリアクションとして返す種類数 */
const TOP_REACTIONS = 5;

/** 関わったユーザーの候補数。凍結・削除済みの人を後で除くため、表示する数より多めに取る */
const TOP_USER_CANDIDATES = 15;

/** リアクションの使用例の候補数。後から見られなくなった投稿を除くため、表示する 1 件より多めに取る */
const EXAMPLE_CANDIDATES = 5;

/** リアクションの種類ごとの件数 */
export type ReactionCount = { reaction: string; count: number };

/** 他の人との関わりの集計。bot を含めるかどうかで変わるもの */
export type YearReviewSocial = {
	/** いちばん多く送ったリアクションを付けた投稿。新しい順の候補 */
	exampleNoteIds: string[];
	sentReactionsCount: number;
	sentReactions: ReactionCount[];
	receivedReactionsCount: number;
	receivedReactions: ReactionCount[];
	/** 返信とリアクションを送り合った回数の多い順 */
	users: UserInteraction[];
};

/** 1 年分の集計結果（id と件数だけ） */
export type YearReviewAggregates = {
	/** 集計した日時（ISO 8601） */
	aggregatedAt: string;
	notesCount: number;
	repliesCount: number;
	renotesCount: number;
	filesCount: number;
	activeDays: number;
	/** 1 月から 12 月の投稿数 */
	monthly: number[];
	/** 0 時台から 23 時台（日本時間）の投稿数 */
	hourly: number[];
	/** いちばん投稿した日（日本時間） */
	busiestDay: { date: string; count: number } | null;
	topNoteId: string | null;
	/** その年の最初の投稿 */
	firstNoteId: string | null;
	/** bot とのやり取りを除いた集計 */
	withoutBots: YearReviewSocial;
	/** bot とのやり取りも含めた集計 */
	withBots: YearReviewSocial;
	/** このサーバーで 1 年間に投稿されたノートの数 */
	serverNotesCount: number;
};

/**
 * 1 年分の自分のノートから求められる集計をまとめて行う SQL。
 *
 * @remarks
 * - `$1` ユーザー id、`$2` 始まり、`$3` 終わり。`(userId, createdAt)` の索引で読む。
 * - ダイレクト投稿は件数には数えるが、個別に見せる投稿と関わったユーザーには使わない
 *   （共有したときに、非公開のやり取りの相手が分からないようにするため）。
 */
const OWN_NOTES_SQL = `
WITH n AS MATERIALIZED (
	SELECT
		id, visibility, score, "replyId", "replyUserId",
		("renoteId" IS NOT NULL AND text IS NULL AND cardinality("fileIds") = 0 AND NOT "hasPoll") AS "isRenote",
		cardinality("fileIds") > 0 AS "hasFile",
		"createdAt" AT TIME ZONE 'Asia/Tokyo' AS jst
	FROM note
	WHERE "userId" = $1 AND "createdAt" >= $2 AND "createdAt" < $3 AND "deletedAt" IS NULL
)
SELECT
	(SELECT json_build_object(
		'notes', count(*),
		'replies', count(*) FILTER (WHERE "replyId" IS NOT NULL),
		'renotes', count(*) FILTER (WHERE "isRenote"),
		'files', count(*) FILTER (WHERE "hasFile")
	) FROM n) AS counts,
	(SELECT json_agg(d) FROM (
		SELECT to_char(jst, 'YYYY-MM-DD') AS date, count(*) AS count FROM n GROUP BY 1 ORDER BY 1
	) d) AS days,
	(SELECT json_agg(h) FROM (
		SELECT extract(hour FROM jst)::int AS hour, count(*) AS count FROM n GROUP BY 1
	) h) AS hours,
	(SELECT id FROM n
		WHERE visibility IN ('public', 'home') AND score > 0 AND NOT "isRenote"
		ORDER BY score DESC, id DESC LIMIT 1
	) AS "topNoteId",
	(SELECT id FROM n
		WHERE visibility IN ('public', 'home') AND NOT "isRenote"
		ORDER BY jst, id LIMIT 1
	) AS "firstNoteId",
	(SELECT json_agg(u) FROM (
		SELECT "replyUserId" AS id, "isBot", count(*) AS count
		FROM n JOIN "user" ON "user".id = "replyUserId"
		WHERE "replyUserId" <> $1 AND visibility <> 'specified'
		GROUP BY 1, 2
	) u) AS replied`;

/**
 * リアクションの一覧 `r` を、種類ごとと相手ごとに数える SQL の後半。
 *
 * @remarks
 * - 後で bot の分を除けるように、相手が bot かどうかで分けて数える。
 * - 種類ごとの集計では、絵文字を選ばずに届いた like（`isLike`）を除く。
 * - 相手ごとの集計では、自分自身とダイレクト投稿へのものを除く。like も関わりの 1 つなので数える。
 */
const COUNT_REACTIONS_SQL = `
SELECT
	(SELECT json_agg(x) FROM (
		SELECT reaction, "isBot", count(*) AS count FROM r WHERE NOT "isLike" GROUP BY 1, 2
	) x) AS reactions,
	(SELECT json_agg(x) FROM (
		SELECT "userId" AS id, "isBot", count(*) AS count FROM r
		WHERE "userId" <> $1 AND visibility <> 'specified'
		GROUP BY 1, 2
	) x) AS users`;

/** 1 年間に送ったリアクションの集計。相手は投稿した人 */
const SENT_REACTIONS_SQL = `
WITH r AS MATERIALIZED (
	SELECT n."userId", u."isBot", r.reaction, n.visibility, false AS "isLike"
	FROM note_reaction r
		JOIN note n ON n.id = r."noteId"
		JOIN "user" u ON u.id = n."userId"
	WHERE r."userId" = $1 AND r."createdAt" >= $2 AND r."createdAt" < $3
)${COUNT_REACTIONS_SQL}`;

/**
 * 1 年間の自分の投稿に付いたリアクションの集計。相手はリアクションした人。
 *
 * @remarks
 * 自動でリアクションする bot がいると、大半がその分になる人がいる。誰が付けたかは
 * `note.reactions` の件数からは分からないので、`note_reaction` を 1 件ずつ数える。
 *
 * Mastodon などから届く、絵文字の無い like は、サーバーの既定のリアクション（`$4`）として保存される。
 * 付けた人が選んだ絵文字ではないので `isLike` の印を付ける。このサーバーの人が付けた同じ絵文字は、
 * 自分で選んだものなので印を付けない。
 */
const RECEIVED_REACTIONS_SQL = `
WITH r AS MATERIALIZED (
	SELECT r."userId", u."isBot", r.reaction, n.visibility,
		u.host IS NOT NULL AND r.reaction = $4 AS "isLike"
	FROM note n
		JOIN note_reaction r ON r."noteId" = n.id
		JOIN "user" u ON u.id = r."userId"
	WHERE n."userId" = $1 AND n."createdAt" >= $2 AND n."createdAt" < $3 AND n."deletedAt" IS NULL
		AND n.reactions <> '{}'
)${COUNT_REACTIONS_SQL}`;

/**
 * 1 年間に受け取った返信の、相手ごとの集計。
 *
 * @remarks
 * NB: `visibility <> 'specified'` は索引 `IDX_note_reply_user_visible` の条件でもある。外すと索引が使われない。
 */
const RECEIVED_REPLIES_SQL = `
SELECT x.id, u."isBot", x.count
FROM (
	SELECT "userId" AS id, count(*)::int AS count FROM note
	WHERE "replyUserId" = $1 AND visibility <> 'specified' AND "createdAt" >= $2 AND "createdAt" < $3
		AND "userId" <> $1 AND "deletedAt" IS NULL
	GROUP BY 1
) x JOIN "user" u ON u.id = x.id`;

/** 指定したリアクション（`$4`、表記ゆれを含む配列）を付けた他の人の投稿を、新しい順に返す。`$5` が false なら bot の投稿を除く */
const EXAMPLE_NOTES_SQL = `
SELECT n.id
FROM note_reaction r
	JOIN note n ON n.id = r."noteId"
	JOIN "user" u ON u.id = n."userId"
WHERE r."userId" = $1 AND r."createdAt" >= $2 AND r."createdAt" < $3 AND r.reaction = ANY($4)
	AND n."userId" <> $1 AND n.visibility IN ('public', 'home') AND n."deletedAt" IS NULL
	AND NOT u."isSuspended" AND NOT u."isDeleted" AND ($5::boolean OR NOT u."isBot")
ORDER BY r."createdAt" DESC LIMIT ${EXAMPLE_CANDIDATES}`;

/**
 * リアクションの件数をまとめ、合計と上位を返す。
 *
 * @remarks
 * ローカルの絵文字は `:name:` と `:name@.:` の 2 通りの書き方があり得るので、そろえてから足す。
 *
 * @param rows - DB から得た種類ごとの件数
 * @returns 合計件数と、多い順の上位
 * @internal
 */
export function summarizeReactions(rows: ReactionCount[]): {
	total: number;
	top: ReactionCount[];
} {
	const counts = new Map<string, number>();
	let total = 0;
	for (const row of rows) {
		const { reaction } = decodeReaction(row.reaction);
		counts.set(reaction, (counts.get(reaction) ?? 0) + row.count);
		total += row.count;
	}
	const top = [...counts]
		.map(([reaction, count]) => ({ reaction, count }))
		.sort((a, b) => b.count - a.count)
		.slice(0, TOP_REACTIONS);
	return { total, top };
}

/**
 * このサーバーで 1 年間に投稿されたノートの数を、グラフ用の集計から求める。
 *
 * @remarks
 * NOTE: グラフの 1 日は UTC 区切りなので、年の境目に 9 時間分のずれがある。割合の目安に使うだけなので許容する。
 *
 * @param year - 年
 * @returns ノートの数
 */
async function countServerNotes(year: number): Promise<number> {
	const dayMs = 24 * 60 * 60 * 1000;
	const lastDay = Math.min(Date.now(), Date.UTC(year, 11, 31));
	const days = Math.floor((lastDay - Date.UTC(year, 0, 1)) / dayMs) + 1;
	const chart = await notesChart.getChart(
		"day",
		days,
		new Date(Date.UTC(year, 0, days)),
	);
	return chart.local.inc.reduce((sum, x) => sum + x, 0);
}

/** 相手が bot かどうかの印が付いた件数の一覧。該当する行が無ければ null */
type BotMarked<T> = (T & { isBot: boolean })[] | null;

/**
 * 他の人との関わりの集計を組み立てる。
 *
 * @param rows - DB から得た件数の一覧
 * @param params - 対象のユーザー id、期間の始まりと終わり
 * @param includeBots - bot とのやり取りを含めるかどうか
 * @returns 集計結果
 */
async function buildSocial(
	rows: {
		sentReactions: BotMarked<ReactionCount>;
		receivedReactions: BotMarked<ReactionCount>;
		replyUsers: BotMarked<UserCount>[];
		reactionUsers: BotMarked<UserCount>[];
	},
	params: unknown[],
	includeBots: boolean,
): Promise<YearReviewSocial> {
	const select = <T>(list: BotMarked<T>) =>
		(list ?? []).filter((x) => includeBots || !x.isBot);

	const sentRows = select(rows.sentReactions);
	const sent = summarizeReactions(sentRows);
	const received = summarizeReactions(select(rows.receivedReactions));

	// 同じ絵文字が `:name:` と `:name@.:` の両方で保存されていることがあるので、両方を探す
	const favorite = sent.top[0]?.reaction;
	const favoriteNotations = [
		...new Set(sentRows.map((x) => x.reaction)),
	].filter((x) => decodeReaction(x).reaction === favorite);
	const examples: { id: string }[] =
		favoriteNotations.length === 0
			? []
			: await getStatsDataSource().query(EXAMPLE_NOTES_SQL, [
					...params,
					favoriteNotations,
					includeBots,
			  ]);

	return {
		exampleNoteIds: examples.map((x) => x.id),
		sentReactionsCount: sent.total,
		sentReactions: sent.top,
		receivedReactionsCount: received.total,
		receivedReactions: received.top,
		users: mergeInteractions(
			rows.replyUsers.map(select),
			rows.reactionUsers.map(select),
			TOP_USER_CANDIDATES,
		),
	};
}

/**
 * DB から 1 年分を集計する。
 *
 * @param userId - 対象のユーザー
 * @param year - 年
 * @returns 集計結果
 */
async function aggregate(
	userId: string,
	year: number,
): Promise<YearReviewAggregates> {
	const { since, until } = getYearRange(year);
	const params = [userId, since, until];
	const ds = getStatsDataSource();

	const [
		[own],
		[sentReactions],
		receivedReplies,
		serverNotesCount,
	] = await Promise.all([
		ds.query(OWN_NOTES_SQL, params),
		ds.query(SENT_REACTIONS_SQL, params),
		ds.query(RECEIVED_REPLIES_SQL, params),
		countServerNotes(year),
	]);
	// 自分のノートをもう一度読むので、上の集計でメモリに載ったあとに行う（同時だとディスクから二重に読む）
	const [receivedReactions] = await ds.query(RECEIVED_REACTIONS_SQL, [
		...params,
		await getFallbackReaction(),
	]);

	const days: { date: string; count: number }[] = own.days ?? [];
	const monthly = new Array<number>(12).fill(0);
	let busiestDay: YearReviewAggregates["busiestDay"] = null;
	for (const day of days) {
		monthly[Number(day.date.slice(5, 7)) - 1] += day.count;
		if (busiestDay == null || day.count > busiestDay.count) busiestDay = day;
	}
	const hourly = new Array<number>(24).fill(0);
	for (const { hour, count } of own.hours ?? []) hourly[hour] = count;

	// 画面ですぐに切り替えられるよう、bot を除いた結果と含めた結果の両方を作っておく
	const rows = {
		sentReactions: sentReactions.reactions,
		receivedReactions: receivedReactions.reactions,
		replyUsers: [own.replied, receivedReplies],
		reactionUsers: [sentReactions.users, receivedReactions.users],
	};
	const [withoutBots, withBots] = await Promise.all([
		buildSocial(rows, params, false),
		buildSocial(rows, params, true),
	]);

	return {
		aggregatedAt: new Date().toISOString(),
		notesCount: own.counts.notes,
		repliesCount: own.counts.replies,
		renotesCount: own.counts.renotes,
		filesCount: own.counts.files,
		activeDays: days.length,
		monthly,
		hourly,
		busiestDay,
		topNoteId: own.topNoteId,
		firstNoteId: own.firstNoteId,
		withoutBots,
		withBots,
		serverNotesCount,
	};
}

/**
 * 保存先の Redis のキー。
 *
 * @remarks
 * NB: {@link YearReviewAggregates} の形を変えたら `v2` の数字を上げ、前の形の結果を読まないようにすること。
 */
const redisKey = (userId: string, year: number) =>
	`yearReview:v2:${userId}:${year}`;

/**
 * 保存してある集計を返す。見るたびに、消えるまでの期限を延ばす。
 *
 * @param userId - 対象のユーザー
 * @param year - 年
 * @returns 集計結果。まだ集計していなければ null
 * @internal
 */
export async function getSavedYearReview(
	userId: string,
	year: number,
): Promise<YearReviewAggregates | null> {
	const saved = await redisClient.get(redisKey(userId, year));
	if (saved == null) return null;
	await redisClient.expire(redisKey(userId, year), REDIS_TTL_SEC);
	return JSON.parse(saved) as YearReviewAggregates;
}

/**
 * ユーザーの 1 年分を集計して保存する。前の結果があれば置き換える。
 *
 * @remarks
 * NB: 数十秒かかることがあるので、API の中で待たずにジョブから呼ぶこと。
 *
 * @param userId - 対象のユーザー（ローカル）
 * @param year - 年
 * @internal
 */
export async function buildYearReview(
	userId: string,
	year: number,
): Promise<void> {
	const result = await aggregate(userId, year);
	await redisClient.set(
		redisKey(userId, year),
		JSON.stringify(result),
		"EX",
		REDIS_TTL_SEC,
	);
}
