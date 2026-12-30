import assert from "node:assert/strict";
import test from "node:test";

import { getYearReviewLinkYear, isYearReviewPeriod } from "./year-review-period.ts";

test("境界値：12月29日から1月7日までの場合、項目を出す期間になる", () => {
	assert.equal(isYearReviewPeriod(new Date("2026-12-28T23:59:59+09:00")), false);
	assert.equal(isYearReviewPeriod(new Date("2026-12-29T00:00:00+09:00")), true);
	assert.equal(isYearReviewPeriod(new Date("2027-01-07T23:59:59+09:00")), true);
	assert.equal(isYearReviewPeriod(new Date("2027-01-08T00:00:00+09:00")), false);
});

test("境界値：日本時間の12月31日になる直前の場合、nullになる", () => {
	assert.equal(getYearReviewLinkYear(new Date("2026-12-31T00:00:00+09:00")), 2026);
	assert.equal(getYearReviewLinkYear(new Date("2026-12-30T23:59:59+09:00")), null);
});

test("境界値：日本時間で年が明けた場合、nullになる", () => {
	assert.equal(getYearReviewLinkYear(new Date("2026-12-31T23:59:59+09:00")), 2026);
	assert.equal(getYearReviewLinkYear(new Date("2027-01-01T00:00:00+09:00")), null);
});

test("異常系：12月以外の31日の場合、nullになる", () => {
	assert.equal(getYearReviewLinkYear(new Date("2027-01-31T12:00:00+09:00")), null);
});
