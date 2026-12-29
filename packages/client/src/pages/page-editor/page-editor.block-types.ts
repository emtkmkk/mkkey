/**
 * @packageDocumentation
 *
 * ページ編集画面で扱うブロックの種類（名前・アイコン・初期値）の定義。
 *
 * @remarks
 * ブロックを追加する入口（ブロック間の「＋」、末尾の追加ボタン）が複数あるため、
 * 種類の一覧と初期値をここに集約している。
 *
 * @internal
 */
import type { InjectionKey, Ref } from "vue";
import { v4 as uuid } from "uuid";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { fixMfmTime } from "@/scripts/preprocess";
import type { MenuItem } from "@/types/menu";

/** 編集中のブロック。種類ごとの項目は各編集コンポーネントが読み書きする。 */
export type EditorBlock = {
	id: string;
	type: string;
	[key: string]: any;
};

/**
 * 新規作成時に選ぶページの種類
 *
 * - article: 文章と画像が中心の記事
 * - dynamic: ブロックに変数・スクリプトを組み合わせるページ
 * - play: スクリプトだけで画面を作るページ
 */
export type PageKind = "article" | "dynamic" | "play";

/** 変数・スクリプトなど、動的なページ向けの機能を表示しているか。編集画面が provide する。 */
export const showAdvancedKey: InjectionKey<Ref<boolean>> =
	Symbol("showAdvanced");

/**
 * ブロックの種類とアイコンの対応
 *
 * @remarks
 * NOTE: `image` は画像・動画・音声を入れられる「メディア」。
 * 保存済みのページとサーバー側の処理がこの名前を使っているため、名前は変えていない。
 */
const blockIcons = {
	text: "ph-text-align-left",
	section: "ph-text-h",
	image: "ph-image",
	note: "ph-chat-circle-text",
	textarea: "ph-article",
	canvas: "ph-paint-brush-household",
	button: "ph-cursor-click",
	radioButton: "ph-radio-button",
	textInput: "ph-textbox",
	textareaInput: "ph-textbox",
	numberInput: "ph-hash",
	switch: "ph-toggle-left",
	counter: "ph-plus-circle",
	if: "ph-question",
	post: "ph-paper-plane-tilt",
} as const;

export type BlockType = keyof typeof blockIcons;

/** 記事を書くときによく使う種類。末尾の追加ボタンに直接並べる。 */
export const articleBlockTypes: BlockType[] = [
	"text",
	"section",
	"image",
	"note",
];

/** 動的なページでよく使う種類。動的なページのときだけ、追加ボタンに直接並べる。 */
export const dynamicBlockTypes: BlockType[] = [
	"button",
	"textInput",
	"switch",
	"if",
];

/** 記事以外の種類。「その他」にまとめる。 */
const otherBlockGroups: { label: () => string; types: BlockType[] }[] = [
	{
		label: () => i18n.ts._pages.contentBlocks,
		types: ["textarea", "canvas"],
	},
	{
		label: () => i18n.ts._pages.inputBlocks,
		types: [
			"button",
			"radioButton",
			"textInput",
			"textareaInput",
			"numberInput",
			"switch",
			"counter",
		],
	},
	{
		label: () => i18n.ts._pages.specialBlocks,
		types: ["if", "post"],
	},
];

/** 入力や条件分岐など、動的なページ向けのブロックが（入れ子の中も含めて）あるか */
export function hasDynamicBlock(blocks: EditorBlock[]): boolean {
	const staticTypes = [...articleBlockTypes, "textarea"];
	return blocks.some(
		(block) =>
			!staticTypes.includes(block.type) ||
			hasDynamicBlock(block.children ?? []),
	);
}

/**
 * 子を持つブロックに `children` が無ければ補う
 *
 * @remarks
 * 以前の編集画面では、追加した直後のセクションと IF に `children` が入らなかった。
 * NB: 編集画面を開いた後に補うと「変更あり」と誤って判定されるため、読み込み時に行う。
 */
export function fillMissingChildren(blocks: EditorBlock[]): void {
	for (const block of blocks) {
		if (block.type === "section" || block.type === "if") {
			block.children ??= [];
		}
		if (block.children) fillMissingChildren(block.children);
	}
}

/**
 * 保存用に、文章の中の日時（`$[time ]`）を書いた人の時刻で確定させた写しを作る
 *
 * @remarks
 * 編集中の内容は書き換えない。送信する内容にだけ使う。
 */
export function fixBlockTimes(blocks: EditorBlock[]): EditorBlock[] {
	// MFM として表示する項目
	const mfmKeys = ["text", "content", "message"];
	return blocks.map((block) => {
		const fixed = { ...block };
		if (["text", "post", "button"].includes(block.type)) {
			for (const key of mfmKeys) {
				if (typeof fixed[key] === "string") {
					fixed[key] = fixMfmTime(fixed[key]);
				}
			}
		}
		if (block.children) fixed.children = fixBlockTimes(block.children);
		return fixed;
	});
}

/** ブロックの表示名を返す */
export function getBlockLabel(type: BlockType): string {
	return i18n.ts._pages.blocks[type];
}

/**
 * メディアブロックに入れたファイルに合わせた、見出しの名前とアイコンを返す
 *
 * @param mime - ファイルの種類（例: `video/mp4`）。まだ入れていないときは undefined
 */
export function getMediaHeading(mime?: string): {
	label: string;
	icon: string;
} {
	const kind = mime?.split("/")[0];
	if (kind === "image") {
		return { label: i18n.ts.image, icon: getBlockIcon("image") };
	}
	if (kind === "video") {
		return { label: i18n.ts.video, icon: "ph-film-strip ph-bold ph-lg" };
	}
	if (kind === "audio") {
		return {
			label: i18n.ts._pages.blocks.audio,
			icon: "ph-music-notes ph-bold ph-lg",
		};
	}
	return { label: getBlockLabel("image"), icon: getBlockIcon("image") };
}

/** ブロックのアイコンの class を返す */
export function getBlockIcon(type: BlockType): string {
	return `${blockIcons[type]} ph-bold ph-lg`;
}

/** 入力された値を変数として持つブロックと、変数名の初期値 */
const variableNamePrefixes: Partial<Record<BlockType, string>> = {
	textInput: "text",
	textareaInput: "text",
	numberInput: "number",
	switch: "switch",
	counter: "counter",
	radioButton: "choice",
};

/**
 * 変数を持つブロックに、ページ内で重ならない変数名を付ける
 *
 * @remarks
 * 変数名が空や重複のままだと、別のブロックの値を書き換えてしまう。
 *
 * @param isUsedName - その名前がすでに使われているか
 */
export function getInitialName(
	type: BlockType,
	isUsedName: (name: string) => boolean,
): { name?: string } {
	const prefix = variableNamePrefixes[type];
	if (prefix == null) return {};
	let i = 1;
	while (isUsedName(`${prefix}${i}`)) i++;
	return { name: `${prefix}${i}` };
}

/**
 * 新しいブロックを作る
 *
 * @remarks
 * NB: 子を持つブロックは `children` が無いと子を追加できないため、必ず空配列で始める。
 *
 * @param type - ブロックの種類
 * @param init - 初期値の上書き
 */
export function createBlock(
	type: BlockType,
	init: Record<string, unknown> = {},
): EditorBlock {
	const defaults: Partial<Record<BlockType, Record<string, unknown>>> = {
		text: { text: "" },
		textarea: { text: "" },
		section: { title: "", children: [] },
		image: { fileId: null },
		note: { note: null, detailed: false },
		canvas: { name: "", width: 300, height: 200 },
		button: {
			text: "",
			primary: false,
			action: "dialog",
			content: "",
			event: "",
			message: "",
			var: null,
			fn: "",
		},
		textInput: { name: "", text: "", default: "" },
		textareaInput: { name: "", text: "", default: "" },
		numberInput: { name: "", text: "", default: 0 },
		switch: { name: "", text: "", default: false },
		counter: { name: "", text: "", inc: 1 },
		radioButton: { name: "", title: "", values: [], default: "" },
		if: { var: null, children: [] },
		post: {
			text: "",
			localOnly: false,
			attachCanvasImage: false,
			canvasId: "",
		},
	};
	return { id: uuid(), type, ...defaults[type], ...init };
}

/** メニューが閉じたあと、元の場所へフォーカスが戻り終わるまでの待ち時間（ミリ秒） */
const MENU_FOCUS_RESTORE_MS = 100;

/**
 * ブロックの種類を選ぶメニューを開く
 *
 * @remarks
 * NOTE: メニューは閉じるときに、開く前にフォーカスがあった要素へフォーカスを戻す。
 * 先にブロックを追加すると、新しい入力欄からカーソルを奪われるため、戻り終わってから結果を返す。
 *
 * @param src - メニューを開いたボタン
 * @param includeArticleBlocks - 記事向けの種類も含めるか
 * @returns 選ばれた種類。選ばずに閉じた場合は null
 */
export async function chooseBlockType(
	src: HTMLElement,
	includeArticleBlocks: boolean,
): Promise<BlockType | null> {
	let selected: BlockType | null = null;
	const toItem = (type: BlockType): MenuItem => ({
		text: getBlockLabel(type),
		icon: getBlockIcon(type),
		action: () => {
			selected = type;
		},
	});

	await os.popupMenu(
		[
			...(includeArticleBlocks ? articleBlockTypes.map(toItem) : []),
			...otherBlockGroups.flatMap((group): MenuItem[] => [
				{ type: "label", text: group.label() },
				...group.types.map(toItem),
			]),
		],
		src,
	);
	await new Promise((resolve) =>
		window.setTimeout(resolve, MENU_FOCUS_RESTORE_MS),
	);

	return selected;
}
