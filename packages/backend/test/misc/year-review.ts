/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の期間の判定のテスト。
 */
import * as assert from "assert";
import {
	canCreateYearReview,
	getYearRange,
	getYearReviewYear,
} from "../../src/misc/year-review-period.js";

describe("year-review-period", () => {
	describe("getYearReviewYear", () => {
		const cases: [string, string, number][] = [
			["境界値：12/28 の終わりの場合、前の年を返す", "2026-12-28T23:59:59+09:00", 2025],
			["境界値：12/29 の始まりの場合、その年を返す", "2026-12-29T00:00:00+09:00", 2026],
			["境界値：大晦日の終わりの場合、その年を返す", "2026-12-31T23:59:59+09:00", 2026],
			["境界値：元日の始まりの場合、前の年を返す", "2027-01-01T00:00:00+09:00", 2026],
			["正常系：作れる期間を過ぎた場合も、前の年を返す", "2027-06-01T00:00:00+09:00", 2026],
		];
		for (const [name, now, expected] of cases) {
			it(name, () => {
				assert.strictEqual(getYearReviewYear(new Date(now)), expected);
			});
		}
	});

	describe("canCreateYearReview", () => {
		const cases: [string, string, boolean][] = [
			["境界値：12/28 の終わりの場合、false を返す", "2026-12-28T23:59:59+09:00", false],
			["境界値：12/29 の始まりの場合、true を返す", "2026-12-29T00:00:00+09:00", true],
			["境界値：1/7 の終わりの場合、true を返す", "2027-01-07T23:59:59+09:00", true],
			["境界値：1/8 の始まりの場合、false を返す", "2027-01-08T00:00:00+09:00", false],
		];
		for (const [name, now, expected] of cases) {
			it(name, () => {
				assert.strictEqual(canCreateYearReview(new Date(now)), expected);
			});
		}
	});

	describe("getYearRange", () => {
		it("正常系：日本時間の元日 0 時から翌年の元日 0 時までを返す", () => {
			const { since, until } = getYearRange(2026);
			assert.strictEqual(since.toISOString(), "2025-12-31T15:00:00.000Z");
			assert.strictEqual(until.toISOString(), "2026-12-31T15:00:00.000Z");
		});
	});
});
