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
import { decodeReaction } from "@/misc/reaction-lib.js";
import {
	mergeInteractions,
	type UserInteraction,
} from "@/misc/year-review-interactions.js";
import { getYearRange } from "@/misc/year-review-period.js";
import { notesChart } from "@/services/chart/index.js";

/** 集計結果を Redis に残す秒数。利用できる期間（約 43 日）の間は消えない長さにする */
const REDIS_TTL_SEC = 45 * 24 * 60 * 60;

/** 上位のリアクションとして返す種類数 */
const TOP_REACTIONS = 5;

/** 関わったユーザーの候補数。凍結・削除済みの人を後で除くため、表示する数より多めに取る */
const TOP_USER_CANDIDATES = 15;

/** リアクションの使用例の候補数。後から見られなくなった投稿を除くため、表示する 1 件より多めに取る */
const EXAMPLE_CANDIDATES = 5;

/** リアクションの種類ごとの件数 */
export type ReactionCount = { reaction: string; count: number };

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
	/** いちばん多く送ったリアクションを付けた投稿。新しい順の候補 */
	exampleNoteIds: string[];
	sentReactionsCount: number;
	sentReactions: ReactionCount[];
	receivedReactionsCount: number;
	receivedReactions: ReactionCount[];
	/** 返信とリアクションを送り合った回数の多い順 */
	users: UserInteraction[];
	/** このサーバーで 1 年間に投稿されたノートの数 */
	serverNotesCount: number;
};

/**
 * 1 年分の自分のノートから求められる集計をまとめて行う SQL。
 *
 * @remarks
 * - `$1` ユーザー id、`$2` 始まり、`$3` 終わり。`(userId, createdAt)` の索引で読む。
 * - 受け取ったリアクションは `note.reactions` を足し合わせる。`note_reaction` を引くより桁違いに軽い。
 * - ダイレクト投稿は件数には数えるが、個別に見せる投稿と関わったユーザーには使わない
 *   （共有したときに、非公開のやり取りの相手が分からないようにするため）。
 */
const OWN_NOTES_SQL = `
WITH n AS MATERIALIZED (
	SELECT
		id, visibility, score, reactions, "replyId", "replyUserId",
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
	(SELECT json_agg(r) FROM (
		SELECT e.key AS reaction, sum(e.value::int) AS count
		FROM n, jsonb_each_text(n.reactions) e GROUP BY 1
	) r) AS received,
	(SELECT json_agg(u) FROM (
		SELECT "replyUserId" AS id, count(*) AS count FROM n
		WHERE "replyUserId" IS NOT NULL AND "replyUserId" <> $1 AND visibility <> 'specified'
		GROUP BY 1
	) u) AS replied`;

/** 1 年間に送ったリアクションの集計 */
const SENT_REACTIONS_SQL = `
SELECT reaction, count(*)::int AS count FROM note_reaction
WHERE "userId" = $1 AND "createdAt" >= $2 AND "createdAt" < $3
GROUP BY 1`;

/**
 * 1 年間に受け取った返信の、相手ごとの集計。
 *
 * @remarks
 * NB: `visibility <> 'specified'` は索引 `IDX_note_reply_user_visible` の条件でもある。外すと索引が使われない。
 */
const RECEIVED_REPLIES_SQL = `
SELECT "userId" AS id, count(*)::int AS count FROM note
WHERE "replyUserId" = $1 AND visibility <> 'specified' AND "createdAt" >= $2 AND "createdAt" < $3
	AND "userId" <> $1 AND "deletedAt" IS NULL
GROUP BY 1`;

/** 1 年間に送ったリアクションの、相手ごとの集計。ダイレクト投稿へのものは除く */
const SENT_REACTION_USERS_SQL = `
SELECT n."userId" AS id, count(*)::int AS count
FROM note_reaction r JOIN note n ON n.id = r."noteId"
WHERE r."userId" = $1 AND r."createdAt" >= $2 AND r."createdAt" < $3
	AND n."userId" <> $1 AND n.visibility <> 'specified'
GROUP BY 1`;

/** 1 年間の自分の投稿に付いたリアクションの、相手ごとの集計。ダイレクト投稿へのものは除く */
const RECEIVED_REACTION_USERS_SQL = `
SELECT r."userId" AS id, count(*)::int AS count
FROM note n JOIN note_reaction r ON r."noteId" = n.id
WHERE n."userId" = $1 AND n."createdAt" >= $2 AND n."createdAt" < $3 AND n."deletedAt" IS NULL
	AND n.visibility <> 'specified' AND n.reactions <> '{}' AND r."userId" <> $1
GROUP BY 1`;

/** 指定したリアクション（`$4`、表記ゆれを含む配列）を付けた他の人の投稿を、新しい順に返す */
const EXAMPLE_NOTES_SQL = `
SELECT n.id
FROM note_reaction r
	JOIN note n ON n.id = r."noteId"
	JOIN "user" u ON u.id = n."userId"
WHERE r."userId" = $1 AND r."createdAt" >= $2 AND r."createdAt" < $3 AND r.reaction = ANY($4)
	AND n."userId" <> $1 AND n.visibility IN ('public', 'home') AND n."deletedAt" IS NULL
	AND NOT u."isSuspended" AND NOT u."isDeleted"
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
export function summarizeReactions(rows: ReactionCount[] | null): {
	total: number;
	top: ReactionCount[];
} {
	const counts = new Map<string, number>();
	let total = 0;
	for (const row of rows ?? []) {
		// リアクションを取り消すと、ノート側に 0 以下の件数が残ることがある
		if (row.count <= 0) continue;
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
		sentRows,
		receivedReplies,
		sentReactionUsers,
		serverNotesCount,
	] = await Promise.all([
		ds.query(OWN_NOTES_SQL, params),
		ds.query(SENT_REACTIONS_SQL, params) as Promise<ReactionCount[]>,
		ds.query(RECEIVED_REPLIES_SQL, params),
		ds.query(SENT_REACTION_USERS_SQL, params),
		countServerNotes(year),
	]);
	// 自分のノートをもう一度読むので、上の集計でメモリに載ったあとに行う（同時だとディスクから二重に読む）
	const receivedReactionUsers = await ds.query(
		RECEIVED_REACTION_USERS_SQL,
		params,
	);

	const days: { date: string; count: number }[] = own.days ?? [];
	const monthly = new Array<number>(12).fill(0);
	let busiestDay: YearReviewAggregates["busiestDay"] = null;
	for (const day of days) {
		monthly[Number(day.date.slice(5, 7)) - 1] += day.count;
		if (busiestDay == null || day.count > busiestDay.count) busiestDay = day;
	}
	const hourly = new Array<number>(24).fill(0);
	for (const { hour, count } of own.hours ?? []) hourly[hour] = count;

	const sent = summarizeReactions(sentRows);
	const received = summarizeReactions(own.received);

	// 同じ絵文字が `:name:` と `:name@.:` の両方で保存されていることがあるので、両方を探す
	const favorite = sent.top[0]?.reaction;
	const favoriteNotations = sentRows
		.map((x) => x.reaction)
		.filter((x) => decodeReaction(x).reaction === favorite);
	const examples: { id: string }[] =
		favoriteNotations.length === 0
			? []
			: await ds.query(EXAMPLE_NOTES_SQL, [...params, favoriteNotations]);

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
		exampleNoteIds: examples.map((x) => x.id),
		sentReactionsCount: sent.total,
		sentReactions: sent.top,
		receivedReactionsCount: received.total,
		receivedReactions: received.top,
		users: mergeInteractions(
			[own.replied, receivedReplies],
			[sentReactionUsers, receivedReactionUsers],
			TOP_USER_CANDIDATES,
		),
		serverNotesCount,
	};
}

/** 保存先の Redis のキー */
const redisKey = (userId: string, year: number) =>
	`yearReview:${userId}:${year}`;

/**
 * 保存してある集計を返す。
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
	return saved == null ? null : (JSON.parse(saved) as YearReviewAggregates);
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
