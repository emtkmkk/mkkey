/**
 * @packageDocumentation
 *
 * 「今年の振り返り」で、1 年間の投稿数から称号を決める。
 *
 * @remarks
 * - 投稿数だけで決める。他の人の投稿数や順位には左右されない。
 * - 称号の名前と説明は `locales` の `_yearReview._ranks` にあり、ここでは区切りとキーだけを持つ。
 *
 * @public
 */

/**
 * 称号の区切り。投稿数が `min` 以上なら、その称号になる。
 *
 * @remarks
 * NB: `min` の小さい順に並べること。{@link getYearReviewRank} がこの順番を前提にしている。
 *
 * @public
 */
export const YEAR_REVIEW_RANKS = [
	{ min: 0, key: "n0" },
	{ min: 1, key: "n1" },
	{ min: 30, key: "n30" },
	{ min: 100, key: "n100" },
	{ min: 365, key: "n365" },
	{ min: 1100, key: "n1100" },
	{ min: 3000, key: "n3000" },
	{ min: 5500, key: "n5500" },
	{ min: 10000, key: "n10000" },
	{ min: 28000, key: "n28000" },
] as const;

/** 称号を表すキー（`locales` の `_yearReview._ranks` の項目名） @public */
export type YearReviewRankKey = typeof YEAR_REVIEW_RANKS[number]["key"];

/**
 * 1 年間の投稿数に対応する称号のキーを返す。
 *
 * @param notesCount - 1 年間の投稿数
 * @returns 称号のキー
 * @public
 */
export function getYearReviewRank(notesCount: number): YearReviewRankKey {
	let key: YearReviewRankKey = YEAR_REVIEW_RANKS[0].key;
	for (const rank of YEAR_REVIEW_RANKS) {
		if (notesCount >= rank.min) key = rank.key;
	}
	return key;
}

/** ドラムロールで、最後の称号の区間にかける時間。他の区間を 1 とした比 */
const LAST_SEGMENT_WEIGHT = 3;

/**
 * 投稿数のドラムロールで通る区間（称号の区切りから次の区切りまで）を返す。
 *
 * @param notesCount - 最後に止まる投稿数
 * @returns 区間の端の投稿数。0 から始まり `notesCount` で終わる
 */
function getRollStops(notesCount: number): number[] {
	const passed = YEAR_REVIEW_RANKS.map((x) => x.min).filter(
		(min) => min < notesCount,
	);
	return [...passed, notesCount];
}

/**
 * ドラムロールの長さを、区間 1 つ分を 1 として返す。
 *
 * @param notesCount - 最後に止まる投稿数
 * @returns 長さ。動かすものが無ければ 0
 * @public
 */
export function getRollLength(notesCount: number): number {
	const segments = getRollStops(notesCount).length - 1;
	return segments <= 0 ? 0 : segments - 1 + LAST_SEGMENT_WEIGHT;
}

/**
 * ドラムロールの途中で表示する投稿数を返す。
 *
 * @remarks
 * 単純に一定の速さで増やすと、投稿が多い人では下の称号が一瞬で過ぎて見えない。
 * そのため、称号ごとに同じ時間をかけ、最後の区間だけ長めにして少しずつ遅くする。
 *
 * @param notesCount - 最後に止まる投稿数
 * @param position - 経過した長さ（0 から {@link getRollLength} まで）
 * @returns 表示する投稿数
 * @public
 */
export function getRollingCount(notesCount: number, position: number): number {
	if (position >= getRollLength(notesCount)) return notesCount;
	const stops = getRollStops(notesCount);
	const lastIndex = stops.length - 2;
	const index = Math.min(Math.max(0, Math.floor(position)), lastIndex);
	const from = stops[index];
	const to = stops[index + 1];
	const ratio =
		index === lastIndex
			? 1 - (1 - (position - index) / LAST_SEGMENT_WEIGHT) ** 3
			: position - index;
	return Math.floor(from + (to - from) * Math.max(0, ratio));
}
