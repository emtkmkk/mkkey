/**
 * @packageDocumentation
 *
 * 「今年の振り返り」を作れる期間と、対象の年を決める。
 *
 * @remarks
 * - 期間を過ぎても、作ってある振り返りは次の期間が始まるまで見られる。
 * - 期間も年の区切りも日本時間で考える（サーバーのタイムゾーン設定には依存しない）。
 * - NB: ナビゲーションに項目を出すかどうかは client 側でも同じ期間で判定している。
 *   期間を変えるときは `packages/client/src/scripts/year-review-period.ts` も合わせて変えること。
 *
 * @internal
 */

/** 日本時間と UTC の差（ミリ秒） */
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 作れる期間の始まり（日本時間のこの日の 0 時から） */
export const YEAR_REVIEW_START = { month: 12, day: 29 } as const;

/** 作れる期間の終わり（翌年の日本時間のこの日いっぱいまで） */
export const YEAR_REVIEW_END = { month: 1, day: 7 } as const;

/** 日本時間での年と、月 * 100 + 日 を返す */
function getJstDate(now: Date): { year: number; monthDay: number } {
	// 9 時間ずらしてから UTC として読むと、日本時間の年月日になる
	const jst = new Date(now.getTime() + JST_OFFSET_MS);
	return {
		year: jst.getUTCFullYear(),
		monthDay: (jst.getUTCMonth() + 1) * 100 + jst.getUTCDate(),
	};
}

/**
 * いま振り返りの対象になる年を返す。
 *
 * @param now - 判定する時刻
 * @returns 対象の年。次の期間が始まるまでは前の年
 * @internal
 */
export function getYearReviewYear(now: Date): number {
	const { year, monthDay } = getJstDate(now);
	const start = YEAR_REVIEW_START.month * 100 + YEAR_REVIEW_START.day;
	return monthDay >= start ? year : year - 1;
}

/**
 * いまが、振り返りを新しく作れる期間かどうかを返す。
 *
 * @param now - 判定する時刻
 * @returns 作れるなら true
 * @internal
 */
export function canCreateYearReview(now: Date): boolean {
	const { monthDay } = getJstDate(now);
	return (
		monthDay >= YEAR_REVIEW_START.month * 100 + YEAR_REVIEW_START.day ||
		monthDay <= YEAR_REVIEW_END.month * 100 + YEAR_REVIEW_END.day
	);
}

/**
 * 日本時間での 1 年の範囲を返す。
 *
 * @param year - 年
 * @returns `since` 以上 `until` 未満
 * @internal
 */
export function getYearRange(year: number): { since: Date; until: Date } {
	return {
		since: new Date(Date.UTC(year, 0, 1) - JST_OFFSET_MS),
		until: new Date(Date.UTC(year + 1, 0, 1) - JST_OFFSET_MS),
	};
}
