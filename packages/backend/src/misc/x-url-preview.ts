/**
 * @packageDocumentation
 *
 * X（旧 Twitter）の URL プレビュー用の判定と、HTML からの情報の取り出し。
 *
 * @remarks
 * - X は User-Agent が `Twitterbot/1.0` のときだけ、投稿内容の入った OGP を返す（2026-12 に確認）。
 *   それ以外には中身の無い HTML を 200 で返すため、取得失敗にはならず、タイトルが「X」だけのカードになる。
 * - Summaly 2.7.0 は User-Agent を外から変えられないので、X だけは自前で取得してここで読み取る。
 * - X から中身を取れなかった投稿は、公式の oEmbed で投稿者名と本文だけを補う（{@link resolveXPreview}）。
 *   oEmbed は画像を返さず、プロフィールにも使えないため、普段は使わない。
 * - ここでは通信をしない（取得は {@link urlPreviewHandler} 側）。テストで config を読まずに済ませるため。
 *
 * @see {@link urlPreviewHandler} Web の URL プレビュー
 * @internal
 */
import cheerio from "cheerio";

/**
 * X のページを取得するときに名乗る User-Agent。
 *
 * @remarks
 * NB: X 側の判定に合わせた値なので、サーバ名などを付け足さない。
 *
 * @internal
 */
export const X_PREVIEW_USER_AGENT = "Twitterbot/1.0";

/** タイトルの最大文字数（Summaly と同じ） */
const MAX_TITLE_LENGTH = 100;

/** 説明文の最大文字数（Summaly と同じ） */
const MAX_DESCRIPTION_LENGTH = 300;

/** X の Web ページのホスト名 */
const X_HOSTNAMES = new Set([
	"x.com",
	"www.x.com",
	"mobile.x.com",
	"twitter.com",
	"www.twitter.com",
	"mobile.twitter.com",
]);

/**
 * X のページから読み取ったプレビュー情報。
 *
 * @remarks
 * Summaly の結果と同じ項目名にしている（クライアントが同じ形で受け取るため）。
 *
 * @internal
 */
export type XPreviewSummary = {
	title: string;
	icon: string;
	description: string | null;
	thumbnail: string | null;
	player: { url: null; width: null; height: null };
	sitename: string;
	url: string;
};

/**
 * X の Web ページのホスト名かどうかを判定する。
 *
 * @param hostname - 判定対象のホスト名
 * @returns X のホスト名なら true
 * @internal
 */
export function isXLikeHostname(hostname: string): boolean {
	return X_HOSTNAMES.has(hostname.toLowerCase());
}

/**
 * X のサムネイル URL が、投稿に付いた画像・動画のものかどうかを判定する。
 *
 * @remarks
 * プロフィール画像や汎用画像は大きく表示したくないため、投稿のメディアだけを true にする。
 *
 * @param thumbnail - サムネイル URL（プロキシ URL に変換する前のもの）
 * @returns 投稿のメディアなら true
 * @internal
 */
export function hasXMediaThumbnail(thumbnail: string | null | undefined): boolean {
	if (!thumbnail) return false;

	try {
		const thumbnailUrl = new URL(thumbnail);
		const host = thumbnailUrl.hostname.toLowerCase();
		const path = thumbnailUrl.pathname.toLowerCase();

		// NOTE: 2026-12 時点の X は、投稿のメディアの og:image をこの URL で返す
		if (host === "jf.x.com") {
			return path.startsWith("/images/media-preview/");
		}

		if (host === "pbs.twimg.com") {
			return (
				path.startsWith("/media/") ||
				path.startsWith("/ext_tw_video_thumb/") ||
				path.startsWith("/amplify_video_thumb/") ||
				path.startsWith("/tweet_video_thumb/")
			);
		}
	} catch {
		// URL として読めないものはメディア扱いしない
	}

	return false;
}

/**
 * X のページの HTML からプレビュー情報を読み取る。
 *
 * @param html - `X_PREVIEW_USER_AGENT` で取得した HTML
 * @param pageUrl - 取得したページの絶対 URL
 * @returns プレビュー情報。タイトルが読み取れない場合は null
 * @internal
 */
export function parseXPreviewHtml(html: string, pageUrl: string): XPreviewSummary | null {
	const $ = cheerio.load(html);
	// og: は property、twitter: は name で書かれているが、入れ替わっても読めるように両方を見る
	const meta = (key: string): string | null =>
		$(`meta[property="${key}"]`).attr("content")?.trim() ||
		$(`meta[name="${key}"]`).attr("content")?.trim() ||
		null;

	const title =
		meta("og:title") || meta("twitter:title") || $("title").first().text().trim();
	if (!title) return null;

	const description = meta("og:description") || meta("twitter:description");
	const thumbnail = meta("og:image") || meta("twitter:image");
	const icon = $('link[rel="icon"]').attr("href") || "/favicon.ico";

	return {
		title: clip(title, MAX_TITLE_LENGTH),
		icon: new URL(icon, pageUrl).href,
		description: description ? clip(description, MAX_DESCRIPTION_LENGTH) : null,
		thumbnail: thumbnail ? new URL(thumbnail, pageUrl).href : null,
		player: { url: null, width: null, height: null },
		sitename: meta("og:site_name") || new URL(pageUrl).hostname,
		url: pageUrl,
	};
}

/**
 * X の投稿 URL から、oEmbed の問い合わせ先 URL を作る。
 *
 * @remarks
 * NOTE: `/status/ID/photo/1` のような URL をそのまま渡すと 404 になるため、投稿 ID だけの URL に直して渡す。
 *
 * @param pageUrl - X のページの URL
 * @returns oEmbed の URL。投稿の URL でない場合は null
 * @internal
 */
export function buildXOembedUrl(pageUrl: string): string | null {
	const id = new URL(pageUrl).pathname.match(/^\/.+\/status(?:es)?\/(\d+)/)?.[1];
	if (!id) return null;
	const params = new URLSearchParams({
		url: `https://x.com/i/status/${id}`,
		omit_script: "1",
	});
	return `https://publish.x.com/oembed?${params}`;
}

/**
 * oEmbed の応答からプレビュー情報を作る。
 *
 * @param payload - oEmbed の応答（外部の値なので型を信用しない）
 * @param pageUrl - 元のページの URL
 * @returns プレビュー情報。投稿者名が読み取れない場合は null
 * @internal
 */
export function parseXOembed(payload: unknown, pageUrl: string): XPreviewSummary | null {
	const { author_name: name, author_url: authorUrl, html } =
		(payload ?? {}) as Record<string, unknown>;
	if (typeof name !== "string" || !name) return null;

	const screenName =
		typeof authorUrl === "string" ? authorUrl.match(/\/(\w+)$/)?.[1] : undefined;

	// 本文は埋め込み用 HTML の最初の段落に入っている
	const $ = cheerio.load(typeof html === "string" ? html : "");
	const body = $("blockquote > p").first();
	body.find("br").replaceWith("\n");
	const text = body
		.text()
		// 画像・動画の代わりに入る短縮リンクは、カードでは役に立たないので取り除く
		.replace(/\s*pic\.(?:twitter|x)\.com\/\w+/g, "")
		.trim();

	return {
		title: clip(screenName ? `${name} (@${screenName})` : name, MAX_TITLE_LENGTH),
		icon: "https://x.com/favicon.ico",
		description: text ? clip(text, MAX_DESCRIPTION_LENGTH) : null,
		thumbnail: null,
		player: { url: null, width: null, height: null },
		sitename: "X",
		url: pageUrl,
	};
}

/**
 * X のページからプレビュー情報を作り、中身が無ければ oEmbed で補う。
 *
 * @remarks
 * - 「中身が無い」は、本文も投稿のメディアも無いこと。X は取得を断るときも、タイトルが「X」だけのページを 200 で返す。
 * - 404 / 410 は投稿が無いという答えなので、oEmbed には問い合わせない。
 * - oEmbed でも補えなければ、X から得た結果（または元のエラー）をそのまま返す。
 *
 * @param pageUrl - X のページの URL
 * @param fetchPage - ページを取得する関数
 * @param fetchOembed - oEmbed の URL から JSON を取得する関数
 * @returns プレビュー情報と、取得できたページ（取得に失敗して oEmbed で補った場合は null）
 * @throws fetchPage のエラー（oEmbed でも補えなかった場合）
 * @throws Error タイトルが読み取れず、oEmbed でも補えなかった場合
 * @internal
 */
export async function resolveXPreview<T extends { html: string }>(
	pageUrl: string,
	fetchPage: () => Promise<T>,
	fetchOembed: (oembedUrl: string) => Promise<unknown>,
): Promise<{ summary: XPreviewSummary; page: T | null }> {
	let page: T | null = null;
	let summary: XPreviewSummary | null = null;
	let pageError: unknown = new Error("failed to parse X preview");
	try {
		page = await fetchPage();
		summary = parseXPreviewHtml(page.html, pageUrl);
	} catch (err) {
		const status = (err as { statusCode?: unknown } | null)?.statusCode;
		if (status === 404 || status === 410) throw err;
		pageError = err;
	}

	const hasContent =
		summary != null &&
		(summary.description != null || hasXMediaThumbnail(summary.thumbnail));
	const oembedUrl = hasContent ? null : buildXOembedUrl(pageUrl);
	if (oembedUrl) {
		try {
			summary = parseXOembed(await fetchOembed(oembedUrl), pageUrl) ?? summary;
		} catch {
			// 補えなかっただけなので、X から得た結果（下の判定）に任せる
		}
	}

	if (summary == null) throw pageError;
	return { summary, page };
}

/** 長い文字列を切り詰める。絵文字の途中で切れないよう、コードポイント単位で数える */
function clip(text: string, max: number): string {
	const chars = Array.from(text);
	return chars.length > max ? `${chars.slice(0, max).join("")}...` : text;
}
