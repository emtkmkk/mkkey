<template>
	<XContainer type="image" :draggable="true" @remove="() => $emit('remove')">
		<template #header>
			<i :class="heading.icon"></i> {{ heading.label }}
		</template>
		<template #func>
			<button
				v-if="file"
				v-tooltip="i18n.ts._pages.changeMedia"
				class="_button"
				type="button"
				:aria-label="i18n.ts._pages.changeMedia"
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
			<template v-else-if="file?.type.startsWith('image/')">
				<img
					class="preview"
					:class="value.size"
					:src="file.url"
					:alt="file.comment ?? file.name"
				/>
				<div
					class="sizes"
					role="group"
					:aria-label="i18n.ts._pages._imageSize.label"
				>
					<span>{{ i18n.ts._pages._imageSize.label }}</span>
					<button
						v-for="size in sizes"
						:key="size"
						class="_button"
						type="button"
						:class="{ active: (value.size ?? 'full') === size }"
						:aria-pressed="(value.size ?? 'full') === size"
						@click="setSize(size)"
					>
						{{ i18n.ts._pages._imageSize[size] }}
					</button>
				</div>
				<p v-if="value.size === 'small'" class="sizeHint">
					{{ i18n.ts._pages._imageSize.smallHint }}
				</p>
			</template>
			<XMediaList
				v-else-if="file"
				class="player"
				:media-list="[file]"
				stacked
			/>
			<div v-else class="empty" tabindex="0" @paste="onPaste">
				<p v-if="notFound" class="notFound">
					<i class="ph-warning-circle ph-bold ph-lg"></i>
					{{ i18n.ts._pages.mediaNotFound }}
				</p>
				<div class="buttons">
					<MkButton primary inline @click="inputEl?.click()"
						><i class="ph-upload-simple ph-bold ph-lg"></i>
						{{ i18n.ts._pages.uploadMedia }}</MkButton
					>
					<MkButton inline @click="chooseFromDrive"
						><i class="ph-cloud ph-bold ph-lg"></i>
						{{ i18n.ts.fromDrive }}</MkButton
					>
				</div>
				<p class="hint">{{ i18n.ts._pages.mediaDropHint }}</p>
			</div>
			<input
				ref="inputEl"
				type="file"
				accept="image/*,video/*,audio/*"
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
 * メディアブロック（画像・動画・音声）の編集欄。
 *
 * @remarks
 * ファイルは、端末からのアップロード・ドロップ・貼り付け・ドライブからの選択で設定できる。
 * 一度に複数のファイルを渡された場合、1 つ目をこのブロックに入れ、
 * 残りはすぐ下に新しいメディアブロックとして追加する。
 *
 * @internal
 */
import { inject, unref } from "vue";
import type * as Misskey from "calckey-js";
import XContainer from "../page-editor.container.vue";
import { createBlock, getMediaHeading } from "../page-editor.block-types";
import type { EditorBlock } from "../page-editor.block-types";
import { pageFilesKey } from "../page-editor.images";
import {
	filterMedia,
	getPastedImages,
	hasDraggedFile,
	receiveDroppedImages,
	uploadImages,
} from "@/scripts/receive-images";
import XMediaList from "@/components/MkMediaList.vue";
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

/** 入れたファイルに合わせた見出し。空のうちは「メディア」 */
const heading = $computed(() => getMediaHeading(file?.type));

/** 選べる画像の大きさ */
const sizes = ["full", "medium", "small"] as const;

/**
 * 画像の大きさを変える
 *
 * @remarks
 * NOTE: 横幅いっぱいは項目ごと消す。以前からあるブロックと同じ形に戻り、「変更あり」と誤って判定されない。
 */
function setSize(size: (typeof sizes)[number]) {
	if (size === "full") {
		delete props.value.size;
	} else {
		props.value.size = size;
	}
}

/** 受け取ったファイルをブロックに反映する。空なら何もしない。 */
function setImages(images: DriveFile[]) {
	if (images.length === 0) return;
	for (const image of images) pageFiles.set(image.id, image);

	const [first, ...rest] = images;
	file = first;
	props.value.fileId = first.id;

	if (rest.length > 0) {
		emit(
			"insert-after",
			rest.map((image) => createBlock("image", { fileId: image.id }))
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
	setImages(filterMedia((await os.selectDriveFile(true)) as DriveFile[]));
}

/** 設定済みのファイルを差し替える。アップロード・ドライブ・URL から選べる。 */
async function chooseFromMenu(ev: MouseEvent) {
	const files = await selectFilesOrNull(ev.currentTarget);
	if (files) setImages(filterMedia(files));
}

/** 保存済みのファイルを表示する */
async function load() {
	const fileId = props.value.fileId;
	if (fileId == null) return;

	file = pageFiles.get(fileId) ?? null;
	if (file) return;

	try {
		const loaded = await os.api("drive/files/show", { fileId });
		pageFiles.set(fileId, loaded);
		// 問い合わせ中に別のファイルへ差し替えられていたら、そちらを優先する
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

		&.medium {
			max-width: 60%;
		}

		&.small {
			max-width: 33%;
			max-height: 16rem;
		}
	}

	> .sizes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		padding: 0.75rem;
		font-size: 0.9em;

		> span {
			margin-right: 0.5rem;
			opacity: 0.7;
		}

		> button {
			padding: 0.5rem 0.875rem;
			border-radius: 0.375rem;

			&:hover,
			&:focus-visible {
				background: var(--accentedBg);
			}

			&.active {
				color: var(--accent);
				background: var(--accentedBg);
				font-weight: bold;
			}
		}
	}

	> .sizeHint {
		margin: 0;
		padding: 0 0.75rem 0.75rem 0.75rem;
		text-align: center;
		font-size: 0.8em;
		opacity: 0.7;
	}

	> .player {
		padding: 0.75rem;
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
