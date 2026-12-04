/**
 * @packageDocumentation
 *
 * `emoji-url-map`（ノート・ユーザーの絵文字を Misskey と同じ Map 形式で扱う変換）の単体テスト。
 *
 * @internal
 */
import * as assert from "assert";
import { toEmojiEntries, toEmojiUrlMap } from "../../src/misc/emoji-url-map.js";
import { resolveReactionEmojiImageUrlFromNote } from "../../src/misc/notification-display-media.js";

describe("emoji-url-map", () => {
	describe("toEmojiUrlMap", () => {
		it("正常系：配列の場合、名前→URL のオブジェクトを返す", () => {
			const map = toEmojiUrlMap([
				{ name: "blobcat", url: "https://example.com/a.png" },
				{ name: "blobcat@example.com", url: "https://example.com/b.png" },
			]);
			assert.deepStrictEqual(map, {
				blobcat: "https://example.com/a.png",
				"blobcat@example.com": "https://example.com/b.png",
			});
		});

		it("正常系：外す名前を渡した場合、その絵文字を含めない", () => {
			const map = toEmojiUrlMap(
				[
					{ name: "blobcat", url: "https://example.com/a.png" },
					{ name: "motif@.", url: "https://example.com/m.png" },
				],
				new Set(["motif@."]),
			);
			assert.deepStrictEqual(map, { blobcat: "https://example.com/a.png" });
		});

		it("境界値：同じ名前が複数ある場合、先に出たものを使う", () => {
			const map = toEmojiUrlMap([
				{ name: "blobcat", url: "https://example.com/first.png" },
				{ name: "blobcat", url: "https://example.com/second.png" },
			]);
			assert.deepStrictEqual(map, { blobcat: "https://example.com/first.png" });
		});

		it("境界値：空配列の場合、空オブジェクトを返す", () => {
			assert.deepStrictEqual(toEmojiUrlMap([]), {});
		});
	});

	describe("toEmojiEntries", () => {
		it("正常系：Map 形式の場合、name / url の配列に直す", () => {
			assert.deepStrictEqual(
				toEmojiEntries({ blobcat: "https://example.com/a.png" }),
				[{ name: "blobcat", url: "https://example.com/a.png" }],
			);
		});

		it("正常系：配列形式の場合、正しい要素だけを返す", () => {
			assert.deepStrictEqual(
				toEmojiEntries([
					{ name: "blobcat", url: "https://example.com/a.png" },
					{ name: 1, url: "https://example.com/b.png" },
					null,
				]),
				[{ name: "blobcat", url: "https://example.com/a.png" }],
			);
		});

		it("異常系：値が URL の文字列でない場合、読み飛ばす", () => {
			assert.deepStrictEqual(
				toEmojiEntries({ blobcat: 1, ok: "https://example.com/a.png" }),
				[{ name: "ok", url: "https://example.com/a.png" }],
			);
		});

		it("境界値：null・文字列の場合、空配列を返す", () => {
			assert.deepStrictEqual(toEmojiEntries(null), []);
			assert.deepStrictEqual(toEmojiEntries(undefined), []);
			assert.deepStrictEqual(toEmojiEntries("blobcat"), []);
		});
	});

	describe("resolveReactionEmojiImageUrlFromNote", () => {
		it("正常系：reactionEmojis が Map 形式の場合、ホスト付きの名前から URL を引く", () => {
			const url = resolveReactionEmojiImageUrlFromNote(":blobcat@.:", {
				emojis: {},
				reactionEmojis: { "blobcat@.": "https://example.com/a.png" },
			});
			assert.strictEqual(url, "https://example.com/a.png");
		});

		it("正常系：emojis が Map 形式の場合、ホスト無しの名前でも引ける", () => {
			const url = resolveReactionEmojiImageUrlFromNote(":blobcat:", {
				emojis: { blobcat: "https://example.com/a.png" },
				reactionEmojis: {},
			});
			assert.strictEqual(url, "https://example.com/a.png");
		});
	});
});
