/**
 * @packageDocumentation
 *
 * ビルド時に「設定項目の一覧」（キー・置き場所のページ・名前）を作る Vite プラグイン。
 *
 * @remarks
 * 設定検索（`pages/settings/mkkey-settings.vue`）、設定へのリンクの名前（`scripts/internal-link.ts`）、
 * サーバーの OGP（`route-titles.json` の `settingLabels`）で使う。
 *
 * 一覧は新しく書かず、設定の画面に付けた `data-setting-key` から読み取る。
 * - 置き場所のページは、`src/router.ts` の `/settings` の子のうち、そのファイルを読み込むもの
 * - 名前は次の順で決める
 *   1. 要素の `data-setting-label`（言語のキー。`_wordMute.muteWords` のような入れ子も可。キーとして引けなければそのままの文字）
 *   2. キーが `defaultStore` の設定で、同じ名前の言語のキーがあればそれ（今までの設定検索と同じ）
 *   3. 要素の中の `<template #label>` にある最初の `i18n.ts.〇〇`
 *   4. 要素の中（`<template>` と `<option>` を除く）にある最初の `i18n.ts.〇〇`
 *   5. 決まらなければ一覧に入れない（ビルドのログに出す）
 * - `data-setting-key` を持つ要素の中にある項目は、外側のキーを `parents` に持つ。
 *   畳まれた `FormFolder` の中の項目へ移動するとき、先に外側を開くため
 * - `:data-setting-key`（中身で変わるキー）は読まない
 *
 * NB: テンプレートは正規表現と簡単な字句解析で読んでいる。Vue のコンパイラは使っていないので、
 * 凝った書き方（属性の中の `>` を引用符の外に書くなど）は読み違えることがある。
 *
 * @internal
 */
import * as fs from "fs";
import * as path from "path";
import type { Plugin } from "vite";
import { readRouterFile, type RawRoute, type RouteLinkTitle } from "./vite.route-titles";

/** 一覧の 1 件 */
export type SettingIndexEntry = {
	/** 設定項目のキー（`data-setting-key`） */
	key: string;
	/** 置き場所のページ（例：`/settings/privacy`） */
	page: string;
	/** 名前（言語のキーか、そのままの文字） */
	label: RouteLinkTitle;
	/** 外側の設定項目のキー（外から順） */
	parents?: string[];
};

const VIRTUAL_ID = "virtual:setting-index";
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`;

/** 閉じタグを持たない HTML の要素 */
const VOID_TAGS = new Set(["br", "hr", "img", "input", "meta", "link", "source", "wbr", "col", "area"]);

// #region 読み取り

/**
 * 言語データから `a.b.c` の形のキーで文字を引く。
 *
 * @param ja - 言語データ
 * @param keyPath - キー
 * @returns 文字（無ければ undefined）
 */
function lookup(ja: Record<string, unknown>, keyPath: string): string | undefined {
	let cur: unknown = ja;
	for (const k of keyPath.split(".")) {
		if (cur == null || typeof cur !== "object") return undefined;
		cur = (cur as Record<string, unknown>)[k];
	}
	return typeof cur === "string" ? cur : undefined;
}

/**
 * `store.ts` の `defaultStore` の設定キーを集める。
 *
 * @param srcDir - クライアントの src
 * @returns 設定キー
 */
function readStoreKeys(srcDir: string): Set<string> {
	const src = fs.readFileSync(path.join(srcDir, "store.ts"), "utf8");
	const start = src.indexOf("export const defaultStore");
	const body = src.slice(start, src.indexOf("\n);", start));
	return new Set([...body.matchAll(/^\t\t(\w+): \{/gm)].map((m) => m[1]));
}

/**
 * 設定の画面のファイル → ページのパス、の表を作る。
 *
 * @param srcDir - クライアントの src
 * @returns ファイル名（例：`privacy.vue`）→ パス（例：`/settings/privacy`）
 */
function readSettingPages(srcDir: string): Map<string, string> {
	const out = new Map<string, string>();
	const settings = readRouterFile(path.join(srcDir, "router.ts")).find((r) => r.path === "/settings");
	const walk = (routes: RawRoute[], base: string) => {
		for (const r of routes) {
			const full = base + r.path;
			const m = r.file?.match(/^\.\/pages\/settings\/(.+\.vue)$/);
			// 同じファイルを 2 か所で読み込んでいたら、先に書いた方を使う（ルーターと同じ）
			if (m && !out.has(m[1]) && !full.includes(":")) out.set(m[1], full);
			walk(r.children, full);
		}
	};
	if (settings) walk(settings.children, settings.path);
	return out;
}

/**
 * タグの終わり（`>`）の位置を探す（引用符の中の `>` は飛ばす）。
 *
 * @param s - テンプレート
 * @param from - `<` の次の位置
 * @returns `>` の位置（無ければ -1）
 */
function tagEnd(s: string, from: number): number {
	let q: string | null = null;
	for (let i = from; i < s.length; i++) {
		const c = s[i];
		if (q) {
			if (c === q) q = null;
		} else if (c === '"' || c === "'") {
			q = c;
		} else if (c === ">") {
			return i;
		}
	}
	return -1;
}

/**
 * 要素の中身から名前の言語のキーを探す。
 *
 * @param inner - 要素の中身
 * @returns 言語のキー（無ければ null）
 */
function findLabelKey(inner: string): string | null {
	// NB: 整形の都合で閉じタグが `</template\n>` と改行されることがあるので `\s*>` で受ける
	const slot = inner.match(/<template\s+(?:#label|v-slot:label)[^>]*>([\s\S]*?)<\/template\s*>/);
	const fromSlot = slot?.[1].match(/i18n\.ts\.([\w.]+)/);
	if (fromSlot) return fromSlot[1];
	const plain = inner
		.replace(/<template[\s\S]*?<\/template\s*>/g, "")
		.replace(/<option[\s\S]*?<\/option\s*>/g, "");
	return plain.match(/i18n\.ts\.([\w.]+)/)?.[1] ?? null;
}

/**
 * 1 つの設定の画面から、設定項目を読み取る。
 *
 * @param src - ファイルの中身
 * @returns キー・名前の手がかり・外側のキー
 */
function readSettingElements(
	src: string,
): { key: string; labelAttr: string | null; labelKey: string | null; parents: string[] }[] {
	const tplEnd = src.search(/<script[\s>]/);
	// コメントは同じ長さの空白にして、位置をずらさずに読み飛ばす
	const tpl = (tplEnd < 0 ? src : src.slice(0, tplEnd)).replace(/<!--[\s\S]*?-->/g, (m) =>
		m.replace(/[^\n]/g, " "),
	);
	const out: ReturnType<typeof readSettingElements> = [];
	const stack: { name: string; key: string | null; labelAttr: string | null; contentStart: number }[] = [];
	const re = /<(\/?)([A-Za-z][\w-]*)/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(tpl)) != null) {
		const end = tagEnd(tpl, m.index + 1);
		if (end < 0) break;
		const [, closing, name] = m;
		re.lastIndex = end + 1;
		if (closing) {
			// 対応する開きタグまで戻す（閉じ忘れがあっても崩れすぎないように）
			const at = stack.map((e) => e.name).lastIndexOf(name);
			if (at < 0) continue;
			for (const e of stack.splice(at).reverse()) {
				if (e.key == null) continue;
				out.push({
					key: e.key,
					labelAttr: e.labelAttr,
					labelKey: findLabelKey(tpl.slice(e.contentStart, m.index)),
					parents: stack.filter((p) => p.key != null).map((p) => p.key as string),
				});
			}
			continue;
		}
		const tag = tpl.slice(m.index, end + 1);
		const key = tag.match(/(?<![:\w-])data-setting-key="(\w+)"/)?.[1] ?? null;
		const labelAttr = tag.match(/(?<![:\w-])data-setting-label="([^"]+)"/)?.[1] ?? null;
		if (tag.endsWith("/>") || VOID_TAGS.has(name.toLowerCase())) {
			if (key != null) {
				out.push({
					key,
					labelAttr,
					labelKey: null,
					parents: stack.filter((p) => p.key != null).map((p) => p.key as string),
				});
			}
			continue;
		}
		stack.push({ name, key, labelAttr, contentStart: end + 1 });
	}
	return out;
}

// #endregion

/**
 * 設定項目の一覧を作る。
 *
 * @param srcDir - クライアントの src
 * @param ja - 日本語の言語データ（名前が引けるかの確認用）
 * @returns 一覧と、名前が決まらなかった項目（`ページ#キー`）
 * @internal
 */
export function buildSettingIndex(
	srcDir: string,
	ja: Record<string, unknown>,
): { entries: SettingIndexEntry[]; unlabeled: string[] } {
	const storeKeys = readStoreKeys(srcDir);
	const pages = readSettingPages(srcDir);
	const entries: SettingIndexEntry[] = [];
	const unlabeled: string[] = [];
	const seen = new Set<string>();
	for (const [file, page] of pages) {
		const full = path.join(srcDir, "pages/settings", file);
		if (!fs.existsSync(full)) continue;
		for (const el of readSettingElements(fs.readFileSync(full, "utf8"))) {
			// 同じページに同じキーが 2 つあれば、先のもの（画面の上にある方）を使う
			const id = `${page}#${el.key}`;
			if (seen.has(id)) continue;
			let label: RouteLinkTitle | null = null;
			if (el.labelAttr) {
				label = lookup(ja, el.labelAttr) != null ? { key: el.labelAttr } : { text: el.labelAttr };
			} else if (storeKeys.has(el.key) && lookup(ja, el.key) != null) {
				label = { key: el.key };
			} else if (el.labelKey && lookup(ja, el.labelKey) != null) {
				label = { key: el.labelKey };
			}
			if (label == null) {
				unlabeled.push(id);
				continue;
			}
			seen.add(id);
			entries.push({ key: el.key, page, label, ...(el.parents.length > 0 ? { parents: el.parents } : {}) });
		}
	}
	return { entries, unlabeled };
}

/**
 * 名前を日本語の文字にする（サーバー用）。
 *
 * @param e - 一覧の 1 件
 * @param ja - 日本語の言語データ
 * @returns 文字
 * @internal
 */
export function settingLabelJa(e: SettingIndexEntry, ja: Record<string, unknown>): string | null {
	if (e.label.key) return lookup(ja, e.label.key) ?? null;
	return e.label.text ?? null;
}

/**
 * プラグインを作る。
 *
 * @param opts - `srcDir`：クライアントの src、`ja`：日本語の言語データ
 * @returns Vite のプラグイン
 * @internal
 */
export default function settingIndex(opts: { srcDir: string; ja: Record<string, unknown> }): Plugin {
	let warned = false;
	return {
		name: "mkkey-setting-index",
		resolveId(id) {
			return id === VIRTUAL_ID ? RESOLVED_VIRTUAL_ID : null;
		},
		load(id) {
			if (id !== RESOLVED_VIRTUAL_ID) return null;
			// 開発サーバーで設定の画面を直したら、一覧も作り直す
			const dir = path.join(opts.srcDir, "pages/settings");
			for (const f of fs.readdirSync(dir)) this.addWatchFile(path.join(dir, f));
			this.addWatchFile(path.join(opts.srcDir, "store.ts"));
			const { entries, unlabeled } = buildSettingIndex(opts.srcDir, opts.ja);
			if (unlabeled.length > 0 && !warned) {
				warned = true;
				this.warn(
					`名前が決まらず設定検索に入らない設定項目があります（data-setting-label を付けてください）: ${unlabeled.join(", ")}`,
				);
			}
			return `export default ${JSON.stringify(entries)};`;
		},
	};
}
