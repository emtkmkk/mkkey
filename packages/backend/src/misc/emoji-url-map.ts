/**
 * @packageDocumentation
 *
 * ノート・ユーザーに付けて返すカスタム絵文字を、Misskey と同じ Map 形式（名前→URL）で扱うための変換処理。
 *
 * @remarks
 * - API の `emojis` / `reactionEmojis` は、以前は `[{ name, url }]` の配列だったが、外部アプリ（Misskey 用クライアント）と
 *   形をそろえるため `{ 名前: URL }` に変えた。
 * - サーバーの中には、pack 済みのノートから URL を探す処理（プッシュ通知・Webhook）や、配列前提の外部ライブラリ（megalodon）がある。
 *   それらが古い形のデータ（キューに残った通知など）を受け取っても動くよう、配列と Map のどちらでも読める
 *   {@link toEmojiEntries} を用意している。
 *
 * @see {@link toEmojiUrlMap}
 * @internal
 */

/**
 * 絵文字 1 つ分（名前と画像 URL）。
 *
 * @remarks
 * `name` は `blobcat`、`blobcat@example.com`、`blobcat@.` のように、作られたときの書き方のまま。
 *
 * @internal
 */
export type EmojiEntry = { name: string; url: string };

/**
 * ノートやユーザーに付けて返す絵文字の一覧（Misskey と同じ形）。キーは絵文字名、値は画像 URL。
 *
 * @internal
 */
export type EmojiUrlMap = Record<string, string>;

/**
 * 絵文字の配列を Map 形式にする。
 *
 * @remarks
 * 同じ名前が複数あるときは先に出たものを使う（populateEmojis は同じ名前に同じ URL を返すので、実際には差は出ない）。
 *
 * @param list - 名前と URL を持つ絵文字の配列
 * @param exclude - 一覧から外す名前（表示者から隠す絵文字など）
 * @returns `{ 名前: URL }`
 * @internal
 */
export function toEmojiUrlMap(
	list: readonly EmojiEntry[],
	exclude?: ReadonlySet<string>,
): EmojiUrlMap {
	const map: EmojiUrlMap = {};
	for (const e of list) {
		if (exclude?.has(e.name)) continue;
		if (!(e.name in map)) map[e.name] = e.url;
	}
	return map;
}

/**
 * 配列形式・Map 形式のどちらで来た絵文字一覧も、`{ name, url }` の配列にそろえる。
 *
 * @remarks
 * 名前か URL が文字列でないものは壊れたデータとして読み飛ばす。それ以外の値（null や文字列）は空配列にする。
 *
 * @param src - ノートやユーザーの `emojis` / `reactionEmojis`
 * @returns 名前と URL の配列
 * @internal
 */
export function toEmojiEntries(src: unknown): EmojiEntry[] {
	if (src == null || typeof src !== "object") return [];
	if (Array.isArray(src)) {
		return src.filter(
			(e): e is EmojiEntry =>
				e != null && typeof e.name === "string" && typeof e.url === "string",
		);
	}
	const list: EmojiEntry[] = [];
	for (const [name, url] of Object.entries(src as Record<string, unknown>)) {
		if (typeof url === "string") list.push({ name, url });
	}
	return list;
}
