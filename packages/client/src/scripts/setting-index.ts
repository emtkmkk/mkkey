/**
 * @packageDocumentation
 *
 * 設定項目の一覧（ビルド時に作る `virtual:setting-index`）を引く。
 *
 * @remarks
 * 設定検索（`pages/settings/mkkey-settings.vue`）、設定項目への移動（`pages/settings/index.vue`）、
 * 貼られた設定へのリンクの名前（`scripts/internal-link.ts`）で使う。
 * 一覧の作り方は `vite.setting-index.ts` を参照。
 *
 * WARNING: `scripts/internal-link.ts` から読まれるので、ここからルーター（`@/router`）や `@/os` を import しないこと。
 * 循環して起動しなくなる（`internal-link.ts` の WARNING を参照）。
 *
 * @internal
 */
import settingIndex, { type SettingIndexEntry } from "virtual:setting-index";
import routeTitles from "virtual:route-titles";
import { i18n } from "@/i18n";

export type { SettingIndexEntry };

/**
 * 言語データを `a.b.c` の形のキーで引く。
 *
 * @param keyPath - キー
 * @returns 文字（無ければ undefined）
 */
function lookupI18n(keyPath: string): string | undefined {
	let cur: unknown = i18n.ts;
	for (const k of keyPath.split(".")) {
		if (cur == null || typeof cur !== "object") return undefined;
		cur = (cur as Record<string, unknown>)[k];
	}
	return typeof cur === "string" ? cur : undefined;
}

/**
 * パスの末尾の `/` やクエリを取り除く。
 *
 * @param pagePath - パス（クエリ付きでもよい）
 * @returns パス
 */
function normalizePath(pagePath: string): string {
	return pagePath.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
}

/**
 * 設定項目の一覧（ビルド時に作ったもの）
 *
 * @internal
 */
export const settingIndexEntries: readonly SettingIndexEntry[] = settingIndex;

/**
 * ページとキーから一覧の項目を探す。
 *
 * @param pagePath - 設定ページのパス（クエリ付きでもよい）
 * @param key - 設定キー
 * @returns 項目（無ければ undefined）
 * @internal
 */
export function findSettingEntry(pagePath: string, key: string): SettingIndexEntry | undefined {
	const page = normalizePath(pagePath);
	return settingIndex.find((e) => e.page === page && e.key === key);
}

/**
 * 項目の名前を、見る人の言語の文字にする。
 *
 * @param entry - 項目
 * @returns 名前
 * @internal
 */
export function settingEntryLabel(entry: SettingIndexEntry): string {
	if (entry.label.key) return lookupI18n(entry.label.key) ?? entry.label.text ?? entry.key;
	return entry.label.text ?? entry.key;
}

/**
 * 項目の名前を、外側の項目（フォルダなど）の名前とつないで返す。
 *
 * @remarks
 * 「このボタンを少し大きくする」のように、外側の名前が無いと何の設定か分からない項目のため。
 * 外側と同じ名前（フォルダの見出しと中のスイッチが同じ文言など）は重ねない。
 *
 * @param entry - 項目
 * @returns 名前（例「3つ目の投稿ボタン > このボタンを少し大きくする」）
 * @internal
 */
export function settingEntryDisplayName(entry: SettingIndexEntry): string {
	const own = settingEntryLabel(entry);
	const names: string[] = [];
	for (const parentKey of entry.parents ?? []) {
		const parent = settingIndex.find((e) => e.page === entry.page && e.key === parentKey);
		if (parent == null) continue;
		const name = settingEntryLabel(parent);
		if (name !== own && !names.includes(name)) names.push(name);
	}
	return [...names, own].join(" > ");
}

/**
 * 設定項目の名前を引く（一覧に無ければ、キーと同じ名前の言語のキーを使う）。
 *
 * @param pagePath - 設定ページのパス
 * @param key - 設定キー
 * @returns 名前（引けなければ undefined）
 * @internal
 */
export function settingLabelFor(pagePath: string, key: string): string | undefined {
	const entry = findSettingEntry(pagePath, key);
	if (entry) return settingEntryDisplayName(entry);
	// NOTE: 一覧に入っていない `defaultStore` の設定（`page` だけ指定されたもの）は、今までどおりキーで引く
	const label = (i18n.ts as Record<string, unknown>)[key];
	return typeof label === "string" ? label : undefined;
}

/**
 * 設定ページの名前を引く（例：`/settings/timeline` →「タイムライン」）。
 *
 * @param pagePath - 設定ページのパス
 * @returns 名前（引けなければ undefined）
 * @internal
 */
export function settingPageTitle(pagePath: string): string | undefined {
	const page = normalizePath(pagePath);
	const entry = routeTitles.find((e) => e.path === page);
	if (entry?.title == null) return undefined;
	if (entry.title.key) return lookupI18n(entry.title.key) ?? entry.title.text;
	return entry.title.text;
}

/**
 * 設定の子ページの一覧（パラメータの無いもの）
 *
 * @remarks
 * 設定検索で、ページそのもの（「セキュリティ」「API」など）も探せるようにするため。
 *
 * @returns パスと名前
 * @internal
 */
export function settingPages(): { path: string; title: string }[] {
	return routeTitles
		.filter((e) => e.path.startsWith("/settings/") && !e.path.includes(":") && !e.keep)
		.map((e) => ({ path: e.path, title: settingPageTitle(e.path) }))
		.filter((e): e is { path: string; title: string } => e.title != null);
}
