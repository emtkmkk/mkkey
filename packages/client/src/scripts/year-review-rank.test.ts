import assert from "node:assert/strict";
import test from "node:test";

import {
	getRollingCount,
	getRollLength,
	getYearReviewRank,
	YEAR_REVIEW_RANKS,
} from "./year-review-rank.ts";

test("境界値：区切りちょうどの場合、その称号になる", () => {
	for (const { min, key } of YEAR_REVIEW_RANKS) {
		assert.equal(getYearReviewRank(min), key);
	}
});

test("境界値：区切りより1件少ない場合、1つ下の称号になる", () => {
	for (let i = 1; i < YEAR_REVIEW_RANKS.length; i++) {
		assert.equal(
			getYearReviewRank(YEAR_REVIEW_RANKS[i].min - 1),
			YEAR_REVIEW_RANKS[i - 1].key,
		);
	}
});

test("正常系：最後の区切りを大きく超える場合、最後の称号のままになる", () => {
	assert.equal(getYearReviewRank(1_000_000), "n28000");
});

test("正常系：ドラムロールの場合、減ることなく増え、途中の称号をすべて通って最後の数で止まる", () => {
	for (const total of [1, 2, 30, 364, 365, 4191, 28000, 42723]) {
		const length = getRollLength(total);
		const seen = new Set<string>();
		let previous = 0;
		// 60fps で 1 区間 0.35 秒のときと同じくらいの細かさで進める
		for (let position = 0; position < length; position += 0.05) {
			const count = getRollingCount(total, position);
			assert.ok(count >= previous && count <= total);
			previous = count;
			seen.add(getYearReviewRank(count));
		}
		assert.equal(getRollingCount(total, length), total);
		seen.add(getYearReviewRank(total));
		const expected = YEAR_REVIEW_RANKS.filter((x) => x.min <= total).length;
		assert.equal(seen.size, expected);
	}
});

test("境界値：投稿が0件の場合、ドラムロールは行わず0になる", () => {
	assert.equal(getRollLength(0), 0);
	assert.equal(getRollingCount(0, 0), 0);
});
