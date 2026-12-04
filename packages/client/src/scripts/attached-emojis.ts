/**
 * @packageDocumentation
 *
 * ノート・ユーザーに付いて届くカスタム絵文字（`emojis` / `reactionEmojis`）を、
 * 届いた形にかかわらず同じ形で扱うための変換処理。
 *
 * @remarks
 * - サーバーは今まで `[{ name, url, hiddenForViewer? }]` の配列で返していたが、
 *   外部アプリ（Misskey 用クライアント）と形をそろえるため、Misskey と同じ `{ 名前: URL }` に切り替える予定。
 * - サーバーとクライアントは同時には入れ替わらない（ブラウザに古いクライアントが残る）ので、
 *   先にクライアントだけを両方の形で読めるようにしておく。この変換はそのためのもの。
 * - Map 形式では絵文字ごとに `hiddenForViewer` を持てないため、隠す絵文字はノートの
 *   `hiddenEmojis`（`emojis` / `reactionEmojis` のキーと同じ書き方の名前の配列）で受け取る想定。
 *
 * REVIEW: `hiddenEmojis` の名前と形は、サーバー側を Map 形式に切り替えるときに確定させる。
 * TODO: サーバー側を Map 形式に切り替え、全クライアントが入れ替わったら、配列を受け付ける分岐を外す。
 *
 * @see {@link toAttachedEmojiList}
 * @internal
 */

/**
 * ノート・ユーザーに付いて届く絵文字 1 つ分。
 *
 * @remarks
 * `name` はサーバーが付けた名前そのまま（`blobcat`、`blobcat@example.com`、`blobcat@.` など）。
 *
 * @internal
 */
export type AttachedEmoji = {
	/** 絵文字名（ホスト付きのこともある） */
	name: string;
	/** 画像 URL */
	url: string;
	/** 表示者から隠す絵文字か（配列形式で届いたときだけ付く） */
	hiddenForViewer?: boolean;
};

/**
 * サーバーから届く絵文字の一覧。今までの配列形式と、Misskey と同じ Map 形式のどちらか。
 *
 * @internal
 */
export type AttachedEmojiSource =
	| readonly AttachedEmoji[]
	| Readonly<Record<string, string>>
	| null
	| undefined;

/**
 * Map 形式を配列に直した結果の置き場。
 *
 * @remarks
 * MkEmoji は 1 つのノートの中で絵文字の数だけ呼ばれるので、同じオブジェクトを毎回作り直さないよう覚えておく。
 * キーは届いたオブジェクトそのものなので、ノートが捨てられれば一緒に消える。
 * OPTIMIZE: 中身を書き換えられた Map 形式のオブジェクトは古い結果を返すが、
 * クライアントは届いたオブジェクトを書き換えず差し替える（{@link useNoteCapture}）ので問題にしていない。
 *
 * @internal
 */
const listCache = new WeakMap<object, AttachedEmoji[]>();

/**
 * 届いた絵文字の一覧を配列形式にそろえる。
 *
 * @remarks
 * 配列はそのまま返す（作り直さない）。Map 形式は `{ name, url }` の配列に直す。
 * 想定外の値（文字列など）は空配列として扱う。
 *
 * @param src - ノートやユーザーの `emojis` / `reactionEmojis`
 * @returns 配列形式の一覧（呼び出し側で書き換えないこと）
 * @internal
 */
export function toAttachedEmojiList(
	src: AttachedEmojiSource,
): readonly AttachedEmoji[] {
	if (src == null || typeof src !== "object") return [];
	if (Array.isArray(src)) return src;

	const cached = listCache.get(src);
	if (cached) return cached;

	const list: AttachedEmoji[] = [];
	for (const [name, url] of Object.entries(src as Record<string, unknown>)) {
		// Misskey の形では値は URL の文字列。それ以外は壊れたデータとして読み飛ばす
		if (typeof url === "string") list.push({ name, url });
	}
	listCache.set(src, list);
	return list;
}
