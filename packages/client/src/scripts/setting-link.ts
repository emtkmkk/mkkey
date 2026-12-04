/**
 * @packageDocumentation
 *
 * 設定項目へのリンク（`/settings/〇〇?setting=キー`）を作ってコピーする。
 *
 * @remarks
 * - リンクを開くと、設定画面（`pages/settings/index.vue`）が `?setting=` を読み、
 *   `data-setting-key` が一致する項目までスクロールして強調する。
 * - 投稿に貼られたときは `scripts/internal-link.ts` が「設定 > タイムライン > 〇〇」のような名前を付ける。
 * - 使う場所は、設定画面の右クリック（長押し）メニューと、設定検索（mkkey-settings）の結果一覧。
 *
 * @internal
 */
import { url } from "@/config";
import { i18n } from "@/i18n";
import { toast } from "@/os";
import copyToClipboard from "@/scripts/copy-to-clipboard";

/**
 * 設定項目へのリンクを作る
 *
 * @param pagePath - 設定ページのパス（例: `/settings/timeline`）。クエリやハッシュが付いていても捨てる
 * @param settingKey - 設定キー（各項目の `data-setting-key` と同じもの）。省略するとページそのものへのリンク
 * @returns サーバーの URL から始まるリンク
 *
 * @example
 * ```ts
 * buildSettingLink("/settings/timeline", "showReplyInNotification");
 * // => "https://mkkey.net/settings/timeline?setting=showReplyInNotification"
 * ```
 *
 * @internal
 */
export function buildSettingLink(pagePath: string, settingKey?: string): string {
	// NOTE: 今いるページの URL に別の `?setting=` が付いていることがあるので、パスだけを使う
	const pathname = new URL(pagePath, url).pathname;
	if (settingKey == null) return `${url}${pathname}`;
	return `${url}${pathname}?setting=${encodeURIComponent(settingKey)}`;
}

/**
 * 設定項目へのリンクをコピーし、コピーしたことを知らせる
 *
 * @param pagePath - 設定ページのパス
 * @param settingKey - 設定キー。省略するとページそのものへのリンク
 *
 * @internal
 */
export function copySettingLink(pagePath: string, settingKey?: string): void {
	copyToClipboard(buildSettingLink(pagePath, settingKey));
	toast(i18n.ts.copied);
}
