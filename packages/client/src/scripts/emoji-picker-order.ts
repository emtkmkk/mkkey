/**
 * @packageDocumentation
 *
 * 絵文字ピッカーのカテゴリ並び順（`emojiPickerOrder`）で使う区分の定義と、
 * ピッカーに出す区分の順番を決める処理。
 *
 * @remarks
 * 設定画面（`pages/settings/emoji-picker-order.vue`）とピッカー（`components/MkEmojiPicker.vue`）の
 * 両方から使う。区分を足すときは、ここ・ピッカーのテンプレート（`sectionKey === '区分'` の箇所）・
 * ロケールの `_emojiPickerSections` をそろえて直すこと。
 *
 * @public
 */

/**
 * 並び替えできる区分の一覧（設定の既定の並び順も兼ねる）
 *
 * @remarks
 * 値はピッカー側の `data-section` 属性・`sectionKey` と一致させる。
 * NB: 保存済みの並び順に入っていない区分はピッカーで表示しない（設定画面で「削除」した扱い）。
 * そのため区分を増やしても、既存ユーザーには設定画面で追加するまで出ない。
 *
 * @public
 */
export const EMOJI_PICKER_ORDER_SECTIONS = [
	"pinned1",
	"pinned2",
	"pinned3",
	"pinned4",
	"pinned5",
	"recentlyUsed",
	"recentlyAddEmojis",
	"recentlyPopularReactions",
	"random",
	"followedCategories",
	"customCategories",
	"uncategorized",
	"unicode",
] as const;

/**
 * 並び替えできる区分の名前
 *
 * @public
 */
export type EmojiPickerOrderSection = (typeof EMOJI_PICKER_ORDER_SECTIONS)[number];

/**
 * 文字列が並び替えできる区分の名前かを調べる
 *
 * @param value - 調べる文字列（保存済みの設定値など）
 * @returns 区分の名前なら true
 * @public
 */
export function isEmojiPickerOrderSection(
	value: string,
): value is EmojiPickerOrderSection {
	return (EMOJI_PICKER_ORDER_SECTIONS as readonly string[]).includes(value);
}

/**
 * ピッカーに出す区分の順番を決める
 *
 * @remarks
 * 並び替えが無効なら既定の順（{@link EMOJI_PICKER_ORDER_SECTIONS}）、有効なら保存済みの並び順を使う。
 * 保存値に重複や今は無い区分が入っていても取り除く（重複したまま描くと同じ key が並んでしまうため）。
 * 保存済みの並び順に無い区分は返さない（＝ピッカーに出さない）。
 *
 * @param enabled - 並び替えが有効か（`enableEmojiPickerOrder`）
 * @param order - 保存済みの並び順（`emojiPickerOrder`）
 * @returns 描く順に並べた区分の一覧
 * @example
 * ```ts
 * resolveEmojiPickerSectionOrder(true, ["unicode", "pinned1", "unicode"]);
 * // => ["unicode", "pinned1"]
 * ```
 * @public
 */
export function resolveEmojiPickerSectionOrder(
	enabled: boolean,
	order: readonly string[],
): EmojiPickerOrderSection[] {
	if (!enabled) return [...EMOJI_PICKER_ORDER_SECTIONS];
	return Array.from(new Set(order)).filter(isEmojiPickerOrderSection);
}
