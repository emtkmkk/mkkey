/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の項目をナビゲーションに出す期間の判定。
 *
 * @remarks
 * 利用できるかどうかを最終的に決めるのは API 側。ここは項目を出すかどうかだけに使う。
 * NB: 期間を変えるときは `packages/backend/src/misc/year-review-period.ts` も合わせて変えること。
 *
 * @public
 */

/** 期間の始まり（日本時間 12 月 20 日）。月 * 100 + 日 で表す */
const START_MONTH_DAY = 1220;

/** 期間の終わり（日本時間 1 月 31 日いっぱい）。月 * 100 + 日 で表す */
const END_MONTH_DAY = 131;

/**
 * いまが「今年の振り返り」を利用できる期間かどうかを返す。
 *
 * @param now - 判定する時刻
 * @returns 期間内なら true
 * @public
 */
export function isYearReviewPeriod(now = new Date()): boolean {
	// 9 時間ずらしてから UTC として読むと、日本時間の月日になる
	const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
	const monthDay = (jst.getUTCMonth() + 1) * 100 + jst.getUTCDate();
	return monthDay >= START_MONTH_DAY || monthDay <= END_MONTH_DAY;
}
