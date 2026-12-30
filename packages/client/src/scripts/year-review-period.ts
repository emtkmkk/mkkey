/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の項目をナビゲーションに出す期間と、上部にリンクを出す日の判定。
 *
 * @remarks
 * 作れるかどうかを最終的に決めるのは API 側で、期間後も作成済みのものは URL から見られる。ここは項目を出すかどうかだけに使う。
 * NB: 期間を変えるときは `packages/backend/src/misc/year-review-period.ts` も合わせて変えること。
 *
 * @public
 */

/** 期間の始まり（日本時間 12 月 29 日）。月 * 100 + 日 で表す */
const START_MONTH_DAY = 1229;

/** 期間の終わり（日本時間 1 月 7 日いっぱい）。月 * 100 + 日 で表す */
const END_MONTH_DAY = 107;

/** 上部にリンクを出す日（日本時間 12 月 31 日）。月 * 100 + 日 で表す */
const LINK_MONTH_DAY = 1231;

/** 日本時間での年と、月 * 100 + 日 を返す */
function getJstDate(now: Date): { year: number; monthDay: number } {
	// 9 時間ずらしてから UTC として読むと、日本時間の年月日になる
	const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
	return {
		year: jst.getUTCFullYear(),
		monthDay: (jst.getUTCMonth() + 1) * 100 + jst.getUTCDate(),
	};
}

/**
 * いまが「今年の振り返り」の項目を出す期間かどうかを返す。
 *
 * @param now - 判定する時刻
 * @returns 期間内なら true
 * @public
 */
export function isYearReviewPeriod(now = new Date()): boolean {
	const { monthDay } = getJstDate(now);
	return monthDay >= START_MONTH_DAY || monthDay <= END_MONTH_DAY;
}

/**
 * 上部に「今年の振り返り」へのリンクを出す日なら、その年を返す。
 *
 * @param now - 判定する時刻
 * @returns 振り返りの年。リンクを出さない日は null
 * @public
 */
export function getYearReviewLinkYear(now = new Date()): number | null {
	const { year, monthDay } = getJstDate(now);
	return monthDay === LINK_MONTH_DAY ? year : null;
}
