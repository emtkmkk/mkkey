/**
 * @packageDocumentation
 *
 * X の URL プレビュー用ヘルパーの単体テスト。
 *
 * @internal
 */
import * as assert from "assert";
import {
	buildXOembedUrl,
	hasXMediaThumbnail,
	isXLikeHostname,
	parseXOembed,
	parseXPreviewHtml,
	resolveXPreview,
} from "../../src/misc/x-url-preview.js";

const PAGE_URL = "https://x.com/alice/status/1";

describe("x-url-preview", () => {
	describe("isXLikeHostname", () => {
		it("正常系：x.com と twitter.com の場合、大文字小文字を問わず true を返す", () => {
			assert.strictEqual(isXLikeHostname("X.com"), true);
			assert.strictEqual(isXLikeHostname("mobile.twitter.com"), true);
		});

		it("異常系：名前が似ているだけの別ホストの場合、false を返す", () => {
			assert.strictEqual(isXLikeHostname("fxtwitter.com"), false);
			assert.strictEqual(isXLikeHostname("x.com.example.com"), false);
		});
	});

	describe("hasXMediaThumbnail", () => {
		it("正常系：投稿のメディアの場合、true を返す", () => {
			assert.strictEqual(hasXMediaThumbnail("https://jf.x.com/images/media-preview/1"), true);
			assert.strictEqual(hasXMediaThumbnail("https://pbs.twimg.com/media/abc.jpg"), true);
		});

		it("異常系：プロフィール画像・汎用画像・不正な値の場合、false を返す", () => {
			assert.strictEqual(hasXMediaThumbnail("https://pbs.twimg.com/profile_images/1/a.jpg"), false);
			assert.strictEqual(hasXMediaThumbnail("https://abs.twimg.com/x-web/assets/og/default-og.jpg"), false);
			assert.strictEqual(hasXMediaThumbnail("invalid"), false);
			assert.strictEqual(hasXMediaThumbnail(null), false);
		});
	});

	describe("parseXPreviewHtml", () => {
		it("正常系：OGP がある場合、投稿の内容を返す", () => {
			const html = `<html><head><title>X</title>
				<meta property="og:site_name" content="X (formerly Twitter)"/>
				<meta property="og:title" content="Alice (@alice) on X"/>
				<meta property="og:description" content="a &amp; b"/>
				<meta content="https://jf.x.com/images/media-preview/1" property="og:image"/>
				<link rel="icon" href="https://abs.twimg.com/favicons/twitter.3.ico"/>
				</head></html>`;
			assert.deepStrictEqual(parseXPreviewHtml(html, PAGE_URL), {
				title: "Alice (@alice) on X",
				icon: "https://abs.twimg.com/favicons/twitter.3.ico",
				description: "a & b",
				thumbnail: "https://jf.x.com/images/media-preview/1",
				player: { url: null, width: null, height: null },
				sitename: "X (formerly Twitter)",
				url: PAGE_URL,
			});
		});

		it("正常系：OGP が無い場合、title 要素と既定のアイコンを使う", () => {
			const summary = parseXPreviewHtml("<title>X</title>", PAGE_URL);
			assert.strictEqual(summary?.title, "X");
			assert.strictEqual(summary?.icon, "https://x.com/favicon.ico");
			assert.strictEqual(summary?.description, null);
			assert.strictEqual(summary?.thumbnail, null);
		});

		it("異常系：タイトルが読み取れない場合、null を返す", () => {
			assert.strictEqual(parseXPreviewHtml("<html></html>", PAGE_URL), null);
		});

		it("境界値：説明文は 300 文字まではそのまま、超えたら絵文字を壊さずに切り詰める", () => {
			const parse = (text: string) =>
				parseXPreviewHtml(
					`<title>X</title><meta property="og:description" content="${text}">`,
					PAGE_URL,
				)?.description;
			assert.strictEqual(parse("😀".repeat(300)), "😀".repeat(300));
			assert.strictEqual(parse("😀".repeat(301)), `${"😀".repeat(300)}...`);
		});
	});

	describe("buildXOembedUrl", () => {
		it("正常系：投稿の URL の場合、余分なパスを除いた投稿を指す URL を返す", () => {
			const out = buildXOembedUrl("https://twitter.com/alice/status/12/photo/1?s=20");
			assert.strictEqual(new URL(out!).searchParams.get("url"), "https://x.com/i/status/12");
			assert.notStrictEqual(buildXOembedUrl("https://x.com/i/web/status/12"), null);
		});

		it("異常系：投稿以外の URL の場合、null を返す", () => {
			assert.strictEqual(buildXOembedUrl("https://x.com/alice"), null);
		});
	});

	const OEMBED = {
		author_name: "Alice",
		author_url: "https://x.com/alice",
		html: '<blockquote class="twitter-tweet"><p>a &amp; b<br>c <a href="https://t.co/x">pic.twitter.com/x</a></p>&mdash; Alice (@alice) <a href="#">date</a></blockquote>',
	};

	describe("parseXOembed", () => {
		it("正常系：投稿者名と本文を返し、改行を残して画像のリンクを取り除く", () => {
			const summary = parseXOembed(OEMBED, PAGE_URL);
			assert.strictEqual(summary?.title, "Alice (@alice)");
			assert.strictEqual(summary?.description, "a & b\nc");
		});

		it("異常系：投稿者名が無い場合、null を返す", () => {
			assert.strictEqual(parseXOembed({ title: "" }, PAGE_URL), null);
			assert.strictEqual(parseXOembed(null, PAGE_URL), null);
		});
	});

	describe("resolveXPreview", () => {
		const EMPTY = { html: "<title>X</title>" };
		const fail = (statusCode: number) => async () => {
			throw Object.assign(new Error(`${statusCode}`), { statusCode });
		};
		/** 呼ばれた回数を数える oEmbed のモック */
		const oembed = (impl: () => Promise<unknown> = async () => OEMBED) => {
			const mock = { calls: 0, fetch: () => { mock.calls++; return impl(); } };
			return mock;
		};

		it("正常系：本文かメディアが取れた場合、oEmbed に問い合わせない", async () => {
			for (const meta of [
				'<meta property="og:description" content="hello">',
				'<meta property="og:image" content="https://jf.x.com/images/media-preview/1">',
			]) {
				const mock = oembed();
				const page = { html: `<title>Alice</title>${meta}` };
				const res = await resolveXPreview(PAGE_URL, async () => page, mock.fetch);
				assert.strictEqual(res.summary.title, "Alice");
				assert.strictEqual(res.page, page);
				assert.strictEqual(mock.calls, 0);
			}
		});

		it("正常系：中身の無いページの場合、oEmbed の内容を返す", async () => {
			const res = await resolveXPreview(PAGE_URL, async () => EMPTY, oembed().fetch);
			assert.strictEqual(res.summary.title, "Alice (@alice)");
		});

		it("正常系：ページの取得を断られた場合、oEmbed の内容を返す", async () => {
			const res = await resolveXPreview(PAGE_URL, fail(403), oembed().fetch);
			assert.strictEqual(res.summary.title, "Alice (@alice)");
			assert.strictEqual(res.page, null);
		});

		it("異常系：投稿が無い（404）場合、oEmbed に問い合わせずエラーをthrowする", async () => {
			const mock = oembed();
			await assert.rejects(resolveXPreview(PAGE_URL, fail(404), mock.fetch), { statusCode: 404 });
			assert.strictEqual(mock.calls, 0);
		});

		it("異常系：oEmbed も失敗した場合、X から得た結果か元のエラーに戻す", async () => {
			const res = await resolveXPreview(PAGE_URL, async () => EMPTY, oembed(fail(500)).fetch);
			assert.strictEqual(res.summary.title, "X");
			await assert.rejects(
				resolveXPreview(PAGE_URL, fail(403), oembed(fail(500)).fetch),
				{ statusCode: 403 },
			);
		});

		it("境界値：プロフィールの場合、中身が無くても oEmbed に問い合わせない", async () => {
			const mock = oembed();
			await resolveXPreview("https://x.com/alice", async () => EMPTY, mock.fetch);
			assert.strictEqual(mock.calls, 0);
		});
	});
});
