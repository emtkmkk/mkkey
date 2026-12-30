/**
 * @packageDocumentation
 *
 * 「今年の振り返り」を利用できる期間と、対象の年を決める。
 *
 * @remarks
 * - 期間も年の区切りも日本時間で考える（サーバーのタイムゾーン設定には依存しない）。
 * - NB: ナビゲーションに項目を出すかどうかは client 側でも同じ期間で判定している。
 *   期間を変えるときは `packages/client/src/scripts/year-review-period.ts` も合わせて変えること。
 *
 * @internal
 */

/** 日本時間と UTC の差（ミリ秒） */
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 利用できる期間の始まり（日本時間のこの日の 0 時から） */
export const YEAR_REVIEW_START = { month: 12, day: 20 } as const;

/** 利用できる期間の終わり（翌年の日本時間のこの日いっぱいまで） */
export const YEAR_REVIEW_END = { month: 1, day: 31 } as const;

/**
 * いま振り返りの対象になる年を返す。
 *
 * @param now - 判定する時刻
 * @returns 対象の年。期間外なら null
 * @internal
 */
export function getYearReviewYear(now: Date): number | null {
	// 9 時間ずらしてから UTC として読むと、日本時間の年月日になる
	const jst = new Date(now.getTime() + JST_OFFSET_MS);
	const monthDay = (jst.getUTCMonth() + 1) * 100 + jst.getUTCDate();

	if (monthDay >= YEAR_REVIEW_START.month * 100 + YEAR_REVIEW_START.day) {
		return jst.getUTCFullYear();
	}
	// 年が明けたあとは、前の年を振り返る
	if (monthDay <= YEAR_REVIEW_END.month * 100 + YEAR_REVIEW_END.day) {
		return jst.getUTCFullYear() - 1;
	}
	return null;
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
