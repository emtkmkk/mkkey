<template>
	<XContainer :draggable="true" @remove="() => $emit('remove')">
		<template #header
			><i class="ph-image ph-bold ph-lg"></i>
			{{ i18n.ts._pages.blocks.image }}</template
		>
		<template #func>
			<button
				v-if="file"
				v-tooltip="i18n.ts._pages.changeImage"
				class="_button"
				type="button"
				:aria-label="i18n.ts._pages.changeImage"
				@click="chooseFromMenu"
			>
				<i class="ph-folder-notch-open ph-bold ph-lg"></i>
			</button>
		</template>

		<section
			class="oyyftmcf"
			:class="{ draghover }"
			@dragover="onDragover"
			@dragleave="draghover = false"
			@drop="onDrop"
		>
			<MkLoading v-if="uploading" />
			<img
				v-else-if="file"
				class="preview"
				:src="file.url"
				:alt="file.comment ?? file.name"
			/>
			<div v-else class="empty" tabindex="0" @paste="onPaste">
				<p v-if="notFound" class="notFound">
					<i class="ph-warning-circle ph-bold ph-lg"></i>
					{{ i18n.ts._pages.imageNotFound }}
				</p>
				<div class="buttons">
					<MkButton primary inline @click="inputEl?.click()"
						><i class="ph-upload-simple ph-bold ph-lg"></i>
						{{ i18n.ts._pages.uploadImage }}</MkButton
					>
					<MkButton inline @click="chooseFromDrive"
						><i class="ph-cloud ph-bold ph-lg"></i>
						{{ i18n.ts.fromDrive }}</MkButton
					>
				</div>
				<p class="hint">{{ i18n.ts._pages.imageDropHint }}</p>
			</div>
			<input
				ref="inputEl"
				type="file"
				accept="image/*"
				multiple
				hidden
				@change="onFileSelected"
			/>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 画像ブロックの編集欄。
 *
 * @remarks
 * 画像は、端末からのアップロード・ドロップ・貼り付け・ドライブからの選択で設定できる。
 * 一度に複数の画像を渡された場合、1 枚目をこのブロックに入れ、
 * 残りはすぐ下に新しい画像ブロックとして追加する。
 *
 * @internal
 */
import { inject, unref } from "vue";
import type * as Misskey from "calckey-js";
import XContainer from "../page-editor.container.vue";
import { createBlock } from "../page-editor.block-types";
import type { EditorBlock } from "../page-editor.block-types";
import {
	filterImages,
	getPastedImages,
	hasDraggedFile,
	pageFilesKey,
	receiveDroppedImages,
	uploadImages,
} from "../page-editor.images";
import MkButton from "@/components/MkButton.vue";
import * as os from "@/os";
import { selectFilesOrNull } from "@/scripts/select-file";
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

const inputEl = $ref<HTMLInputElement | null>(null);
let file = $ref<DriveFile | null>(null);
let notFound = $ref(false);
let uploading = $ref(false);
let draghover = $ref(false);

/** 受け取った画像をブロックに反映する。空なら何もしない。 */
function setImages(images: DriveFile[]) {
	if (images.length === 0) return;
	for (const image of images) pageFiles.set(image.id, image);

	const [first, ...rest] = images;
	file = first;
	props.value.fileId = first.id;

	if (rest.length > 0) {
		emit(
			"insert-after",
			rest.map((image) => createBlock("image", { fileId: image.id })),
		);
	}
}

/** アップロードが終わるまで読み込み中の表示にし、結果を反映する */
async function setUploaded(images: Promise<DriveFile[]>) {
	uploading = true;
	try {
		setImages(await images);
	} finally {
		uploading = false;
	}
}

function onFileSelected() {
	const files = Array.from(inputEl?.files ?? []);
	// 同じファイルを選び直しても change が発火するように、選択を空に戻す
	if (inputEl) inputEl.value = "";
	if (files.length > 0) setUploaded(uploadImages(files));
}

function onPaste(ev: ClipboardEvent) {
	const images = getPastedImages(ev);
	if (images.length === 0) return;
	ev.preventDefault();
	setUploaded(uploadImages(images));
}

function onDragover(ev: DragEvent) {
	if (unref(readonly) || uploading || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	ev.stopPropagation();
	draghover = true;
}

function onDrop(ev: DragEvent) {
	draghover = false;
	if (unref(readonly) || uploading || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	ev.stopPropagation();
	setUploaded(receiveDroppedImages(ev));
}

async function chooseFromDrive() {
	setImages(filterImages((await os.selectDriveFile(true)) as DriveFile[]));
}

/** 設定済みの画像を差し替える。アップロード・ドライブ・URL から選べる。 */
async function chooseFromMenu(ev: MouseEvent) {
	const files = await selectFilesOrNull(ev.currentTarget);
	if (files) setImages(filterImages(files));
}

/** 保存済みの画像を表示する */
async function load() {
	const fileId = props.value.fileId;
	if (fileId == null) return;

	file = pageFiles.get(fileId) ?? null;
	if (file) return;

	try {
		const loaded = await os.api("drive/files/show", { fileId });
		pageFiles.set(fileId, loaded);
		// 問い合わせ中に別の画像へ差し替えられていたら、そちらを優先する
		if (props.value.fileId === fileId) file = loaded;
	} catch {
		// ドライブから削除された場合など。選び直せる状態にする
		notFound = true;
	}
}

load();
</script>

<style lang="scss" scoped>
.oyyftmcf {
	&.draghover {
		background: var(--accentedBg);
		outline: dashed 0.125rem var(--accent);
		outline-offset: -0.375rem;
	}

	> .preview {
		display: block;
		max-width: 100%;
		max-height: 25rem;
		margin: 0 auto;
	}

	> .empty {
		padding: 1.5rem 1rem;
		text-align: center;

		> .notFound {
			margin: 0 0 1rem 0;
			color: var(--error);
		}

		> .buttons {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 0.5rem;
		}

		> .hint {
			margin: 0.75rem 0 0 0;
			font-size: 0.8em;
			opacity: 0.7;
		}
	}
}
</style>
