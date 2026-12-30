/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の「よく関わったユーザー」の計算のテスト。
 */
import * as assert from "assert";
import { mergeInteractions } from "../../src/misc/year-review-interactions.js";

describe("year-review-interactions", () => {
	describe("mergeInteractions", () => {
		it("正常系：送受の返信とリアクションがある場合、相手ごとに足して多い順に返す", () => {
			const result = mergeInteractions(
				[[{ id: "a", count: 3 }], [{ id: "a", count: 2 }, { id: "b", count: 1 }]],
				[[{ id: "b", count: 10 }], [{ id: "b", count: 5 }]],
				5,
			);
			assert.deepStrictEqual(result, [
				{ id: "b", replies: 1, reactions: 15 },
				{ id: "a", replies: 5, reactions: 0 },
			]);
		});

		it("境界値：合計が同じ場合、返信の多い相手が先になる", () => {
			const result = mergeInteractions(
				[[{ id: "b", count: 2 }]],
				[[{ id: "a", count: 2 }]],
				5,
			);
			assert.deepStrictEqual(result.map((x) => x.id), ["b", "a"]);
		});

		it("境界値：人数が上限を超える場合、上限までを返す", () => {
			const list = [1, 2, 3].map((count) => ({ id: `u${count}`, count }));
			assert.deepStrictEqual(
				mergeInteractions([list], [null], 2).map((x) => x.id),
				["u3", "u2"],
			);
		});

		it("境界値：件数が無い場合、空の一覧を返す", () => {
			assert.deepStrictEqual(mergeInteractions([null], [null, []], 5), []);
		});
	});
});
