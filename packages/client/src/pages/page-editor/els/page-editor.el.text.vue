<template>
	<XContainer type="text" :draggable="true" @remove="() => $emit('remove')">
		<section
			class="vckmsadr"
			:class="{ draghover }"
			@dragover="onDragover"
			@dragleave="draghover = false"
			@drop="onDrop"
		>
			<div v-if="!unref(readonly)" class="toolbar">
				<button
					v-for="tool in tools"
					:key="tool.icon"
					v-tooltip="tool.label"
					class="_button"
					type="button"
					:aria-label="tool.label"
					@click="tool.action"
				>
					<i :class="`${tool.icon} ph-bold ph-lg`"></i>
				</button>
			</div>
			<!-- 入力欄の高さを内容に合わせるため、同じ文章を裏側に重ねて置く -->
			<div class="grow" :data-text="text">
				<textarea
					ref="textareaEl"
					v-model="text"
					:placeholder="i18n.ts._pages.textPlaceholder"
					:readonly="unref(readonly)"
					@paste="onPaste"
				></textarea>
			</div>
			<p v-if="uploading > 0" class="uploading">
				<MkLoading :em="true" /> {{ i18n.ts.uploading }}
			</p>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * テキストブロックの編集欄。
 *
 * @remarks
 * MFM の書き方を知らなくても装飾できるよう、よく使うものをボタンにしている。
 * 画像や動画を貼り付けたりドロップしたりすると、このブロックのすぐ下にメディアブロックを追加する。
 *
 * @internal
 */
import { computed, inject, onMounted, onUnmounted, unref } from "vue";
import type * as Misskey from "calckey-js";
import insertTextAtCursor from "insert-text-at-cursor";
import XContainer from "../page-editor.container.vue";
import { createBlock } from "../page-editor.block-types";
import type { EditorBlock } from "../page-editor.block-types";
import { pageFilesKey } from "../page-editor.images";
import {
	getPastedImages,
	hasDraggedFile,
	receiveDroppedImages,
	uploadImages,
} from "@/scripts/receive-images";
import * as os from "@/os";
import { Autocomplete } from "@/scripts/autocomplete";
import { i18n } from "@/i18n";

type DriveFile = Misskey.entities.DriveFile;

const props = defineProps<{
	value: any;
}>();

const emit = defineEmits<{
	(ev: "remove"): void;
	(ev: "insert-after", blocks: EditorBlock[]): void;
}>();

const readonly = inject("readonly", false);
const pageFiles = inject(pageFilesKey, new Map<string, DriveFile>());

const textareaEl = $ref<HTMLTextAreaElement | null>(null);
/** アップロード中の回数。続けて貼り付けた場合に備えて件数で持つ。 */
let uploading = $ref(0);
let draghover = $ref(false);

const text = computed<string>({
	get: () => props.value.text ?? "",
	set: (value) => {
		props.value.text = value;
	},
});

//#region 文字の装飾

const tools = [
	{
		icon: "ph-text-b",
		label: i18n.ts._pages._textTools.bold,
		action: () => wrapSelection("**", "**"),
	},
	{
		icon: "ph-text-strikethrough",
		label: i18n.ts._pages._textTools.strike,
		action: () => wrapSelection("~~", "~~"),
	},
	{
		icon: "ph-text-aa",
		label: i18n.ts._pages._textTools.big,
		action: () => wrapSelection("$[x2 ", "]"),
	},
	{
		icon: "ph-quotes",
		label: i18n.ts._pages._textTools.quote,
		action: quoteSelection,
	},
	{
		icon: "ph-link",
		label: i18n.ts._pages._textTools.link,
		action: insertLink,
	},
	{
		icon: "ph-smiley",
		label: i18n.ts.emoji,
		action: insertEmoji,
	},
	{
		icon: "ph-magic-wand",
		label: i18n.ts.mfm,
		action: insertMfm,
	},
];

/** 選択範囲を記号で囲む。選択が無ければ、記号の間にカーソルを置く。 */
function wrapSelection(before: string, after: string) {
	if (!textareaEl) return;
	const { selectionStart, selectionEnd, value } = textareaEl;
	const selected = value.slice(selectionStart, selectionEnd);

	insertTextAtCursor(textareaEl, before + selected + after);

	const start = selectionStart + before.length;
	textareaEl.setSelectionRange(start, start + selected.length);
}

/** 選択範囲を含む行全体を引用にする */
function quoteSelection() {
	if (!textareaEl) return;
	const { selectionStart, selectionEnd, value } = textareaEl;

	// 引用は行頭の「>」で決まるので、選択範囲を行の先頭と末尾まで広げる
	const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
	const nextBreak = value.indexOf("\n", selectionEnd);
	const end = nextBreak === -1 ? value.length : nextBreak;
	const quoted = value.slice(start, end).replace(/^/gm, "> ");

	textareaEl.setSelectionRange(start, end);
	insertTextAtCursor(textareaEl, quoted);
}

/** 選択した文字をリンクにする。選択が無ければ URL をそのまま入れる。 */
async function insertLink() {
	if (!textareaEl) return;
	const { selectionStart, selectionEnd, value } = textareaEl;
	const label = value.slice(selectionStart, selectionEnd);

	const { canceled, result: url } = await os.inputText({
		title: i18n.ts._pages._textTools.link,
		type: "url",
		placeholder: "https://",
	});
	if (canceled || !url || !textareaEl) return;

	textareaEl.setSelectionRange(selectionStart, selectionEnd);
	insertTextAtCursor(textareaEl, label ? `[${label}](${url})` : url);
}

function insertEmoji(ev: MouseEvent) {
	os.openEmojiPicker(ev.currentTarget as HTMLElement, {}, textareaEl);
}

/**
 * MFM の一覧を出して、選んだ書式を入れられるようにする。
 *
 * @remarks
 * - 投稿フォームの MFM ボタンと同じく「$」を入れ、入力候補（Autocomplete）に一覧を出させる
 * - NB: 選択したまま入れると選んだ文字が「$」に置き換わって消えるので、先に選択の先頭へカーソルを移す
 */
function insertMfm() {
	if (!textareaEl) return;
	const { selectionStart } = textareaEl;
	textareaEl.setSelectionRange(selectionStart, selectionStart);
	insertTextAtCursor(textareaEl, "$");
}

//#endregion

//#region 画像や動画の貼り付けとドロップ

/** アップロードしたファイルを、このブロックのすぐ下に追加する */
async function insertImages(images: Promise<DriveFile[]>) {
	uploading++;
	try {
		const files = await images;
		if (files.length === 0) return;
		for (const file of files) pageFiles.set(file.id, file);
		emit(
			"insert-after",
			files.map((file) => createBlock("image", { fileId: file.id }))
		);
	} finally {
		uploading--;
	}
}

function onPaste(ev: ClipboardEvent) {
	if (unref(readonly)) return;
	const images = getPastedImages(ev);
	if (images.length === 0) return;
	ev.preventDefault();
	insertImages(uploadImages(images));
}

function onDragover(ev: DragEvent) {
	if (unref(readonly) || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	ev.stopPropagation();
	draghover = true;
}

function onDrop(ev: DragEvent) {
	draghover = false;
	if (unref(readonly) || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	ev.stopPropagation();
	insertImages(receiveDroppedImages(ev));
}

//#endregion

let autocomplete: Autocomplete | null = null;

onMounted(() => {
	if (textareaEl) autocomplete = new Autocomplete(textareaEl, text);
});

onUnmounted(() => {
	autocomplete?.detach();
});
</script>

<style lang="scss" scoped>
.vckmsadr {
	&.draghover {
		background: var(--accentedBg);
		outline: dashed 0.125rem var(--accent);
		outline-offset: -0.375rem;
	}

	> .toolbar {
		display: flex;
		flex-wrap: wrap;
		padding: 0.25rem 0.5rem;
		border-bottom: solid 0.0625rem var(--divider);

		> button {
			width: 2.5rem;
			height: 2.25rem;
			border-radius: 0.375rem;

			&:hover,
			&:focus-visible {
				color: var(--accent);
				background: var(--accentedBg);
			}
		}
	}

	> .grow {
		display: grid;

		// NB: 高さを正しく揃えるため、textarea と文字まわりの指定を必ず同じにする
		&::after,
		> textarea {
			grid-area: 1 / 1 / 2 / 2;
			box-sizing: border-box;
			width: 100%;
			min-width: 0;
			min-height: 7.5rem;
			margin: 0;
			padding: 1rem;
			border: none;
			font: inherit;
			font-size: 1rem;
			line-height: 1.7;
			white-space: pre-wrap;
			overflow-wrap: anywhere;
		}

		&::after {
			// 末尾の改行も高さに含めるため、空白を足す
			content: attr(data-text) " ";
			visibility: hidden;
		}

		> textarea {
			appearance: none;
			display: block;
			resize: none;
			overflow: hidden;
			outline: none;
			background: transparent;
			color: var(--fg);
		}
	}

	> .uploading {
		margin: 0;
		padding: 0 1rem 1rem 1rem;
		font-size: 0.85em;
		opacity: 0.7;
	}
}
</style>
