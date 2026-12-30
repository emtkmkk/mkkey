/**
 * @packageDocumentation
 *
 * megalodon の変換関数の差し替え（megalodon-emoji-compat.ts）のテスト。
 *
 * @remarks
 * 引用が何段もつながった投稿で変換が 2^n 回に膨れ、web ワーカーがメモリ不足で落ちた不具合の再発を防ぐ。
 */
import * as assert from "assert";
import misskeyApiModule from "@calckey/megalodon/lib/src/misskey/api_client.js";
import "../../src/server/api/mastodon/megalodon-emoji-compat.js";

const mod = misskeyApiModule as any;
const Converter = mod.Converter ?? mod.default.Converter;

/** 変換に必要な項目だけを持つノートを作る */
function createNote(id: string, override: Record<string, unknown> = {}): any {
	return {
		id,
		createdAt: "2026-12-24T00:00:00.000Z",
		text: `text ${id}`,
		cw: null,
		visibility: "public",
		user: {
			id: `user-${id}`,
			username: "alice",
			host: null,
			name: "Alice",
			avatarUrl: "https://example.com/a.png",
			emojis: {},
		},
		emojis: {},
		reactions: {},
		files: [],
		replyId: null,
		renote: null,
		...override,
	};
}

/** 引用が depth 段つながったノートを作る（id は外側から n<depth> … n0） */
function createQuoteChain(depth: number): any {
	let note = createNote("n0");
	for (let i = 1; i <= depth; i++) note = createNote(`n${i}`, { renote: note });
	return note;
}

describe("megalodon-emoji-compat", () => {
	describe("Converter.note", () => {
		it("正常系：引用投稿の場合、reblog と quote の両方に引用元が入る", () => {
			const status = Converter.note(createQuoteChain(1), "example.com");
			assert.strictEqual(status.id, "n1");
			assert.strictEqual(status.reblog.id, "n0");
			assert.strictEqual(status.quote.id, "n0");
			assert.strictEqual(status.quote.account.id, "user-n0");
			// 片方の書き換えがもう片方に及ばないよう、別のオブジェクトにしている
			assert.notStrictEqual(status.reblog, status.quote);
		});

		it("正常系：本文の無いリノートの場合、quote は null になる", () => {
			const status = Converter.note(
				createNote("r", { text: null, renote: createNote("n0") }),
				"example.com",
			);
			assert.strictEqual(status.reblog.id, "n0");
			assert.strictEqual(status.quote, null);
		});

		it("正常系：引用元の emojis が Map 形式の場合、reblog と quote の両方で配列になる", () => {
			const emojis = { blob: "https://example.com/blob.png" };
			const status = Converter.note(
				createNote("q", { renote: createNote("n0", { emojis }) }),
				"example.com",
			);
			assert.strictEqual(status.reblog.emojis[0].shortcode, "blob");
			assert.strictEqual(status.quote.emojis[0].shortcode, "blob");
		});

		it("境界値：引用が無い場合、reblog と quote は null になる", () => {
			const status = Converter.note(createNote("n0"), "example.com");
			assert.strictEqual(status.reblog, null);
			assert.strictEqual(status.quote, null);
		});

		it("境界値：引用が 30 段つながる場合、連鎖を保ったまま段数に比例する大きさで返す", () => {
			const status = Converter.note(createQuoteChain(30), "example.com");

			let depth = 0;
			for (let s = status; s.reblog; s = s.reblog) depth++;
			assert.strictEqual(depth, 30);
			assert.strictEqual(status.quote.id, "n29");
			assert.strictEqual(status.quote.reblog, null);
			assert.strictEqual(status.quote.quote, null);

			// 出力に含まれる投稿の数: reblog 側 31 件 + quote 側 30 件
			const count = JSON.stringify(status).split('"plain_content"').length - 1;
			assert.strictEqual(count, 61);
		});
	});
});
