<template>
	<MkStickyContainer>
		<template #header
			><MkPageHeader :actions="headerActions" :tabs="headerTabs"
		/></template>
		<MkSpacer :content-max="800" :margin-min="16" :margin-max="32">
			<FormSuspense :p="init">
				<div
					class="gallery-edit _formRoot"
					@dragover="onDragover"
					@dragleave="onDragleave"
					@drop="onDrop"
					@paste="onPaste"
				>
					<div class="media" :class="{ draghover }">
						<XDraggable
							v-if="files.length > 0"
							v-model="files"
							class="files"
							item-key="id"
							animation="150"
							delay="100"
							delay-on-touch-only="true"
						>
							<template #item="{ element, index }">
								<div class="file">
									<button
										class="_button thumbnail"
										type="button"
										:aria-label="element.name"
										@click="openFileMenu(element, $event)"
										@contextmenu.prevent="
											openFileMenu(element, $event)
										"
									>
										<MkDriveFileThumbnail
											class="image"
											:file="element"
											fit="cover"
										/>
									</button>
									<span v-if="index === 0" class="cover">{{
										i18n.ts._gallery.cover
									}}</span>
									<button
										v-tooltip="i18n.ts.remove"
										class="_button remove"
										type="button"
										:aria-label="i18n.ts.remove"
										@click="remove(element)"
									>
										<i class="ph-x ph-bold"></i>
									</button>
									<span
										v-if="element.comment"
										v-tooltip="element.comment"
										class="described"
										>ALT</span
									>
								</div>
							</template>
						</XDraggable>

						<div class="add">
							<MkLoading v-if="uploading" mini />
							<div
								v-else-if="files.length < MAX_FILES"
								class="buttons"
							>
								<MkButton
									inline
									:primary="files.length === 0"
									@click="inputEl?.click()"
									><i
										class="ph-upload-simple ph-bold ph-lg"
									></i>
									{{ i18n.ts._gallery.upload }}</MkButton
								>
								<MkButton inline @click="chooseFromDrive"
									><i class="ph-cloud ph-bold ph-lg"></i>
									{{ i18n.ts.fromDrive }}</MkButton
								>
							</div>
							<p class="hint">
								{{
									files.length === 0
										? i18n.ts._gallery.dropHint
										: i18n.ts._gallery.sortHint
								}}
								({{ files.length }}/{{ MAX_FILES }})
							</p>
						</div>
						<input
							ref="inputEl"
							type="file"
							accept="image/*,video/*"
							multiple
							hidden
							@change="onFileSelected"
						/>
					</div>

					<MkInput v-model="title" class="_formBlock" maxlength="256">
						<template #label>{{ i18n.ts.title }}</template>
					</MkInput>

					<MkTextarea
						v-model="description"
						class="_formBlock"
						maxlength="2048"
						misskey-auto-complete
					>
						<template #label
							>{{ i18n.ts.description }} ({{
								i18n.ts.optional
							}})</template
						>
					</MkTextarea>

					<MkSwitch v-model="isSensitive" class="_formBlock">
						{{ i18n.ts._gallery.sensitive }}
						<template #caption>{{
							i18n.ts._gallery.sensitiveDescription
						}}</template>
					</MkSwitch>

					<div class="submit _formBlock">
						<MkButton
							primary
							inline
							:disabled="!canSave"
							@click="save"
							><i
								class="ph-bold ph-lg"
								:class="
									postId
										? 'ph-floppy-disk-back'
										: 'ph-paper-plane-tilt'
								"
							></i>
							{{
								postId ? i18n.ts.save : i18n.ts._gallery.publish
							}}</MkButton
						>
						<MkButton
							v-if="postId"
							danger
							inline
							class="delete"
							@click="del"
							><i class="ph-trash ph-bold ph-lg"></i>
							{{ i18n.ts.delete }}</MkButton
						>
						<span v-if="!hasRequired" class="hint">{{
							i18n.ts._gallery.required
						}}</span>
					</div>
				</div>
			</FormSuspense>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ギャラリー投稿の作成・編集画面。
 *
 * @remarks
 * - 画像と動画は、端末からのアップロード・ドロップ・貼り付け・ドライブからの選択で追加できる
 * - 並べ替えができ、先頭のものが一覧に表示される
 * - 他の人の投稿は編集できないため、詳細画面へ移動する
 * TODO: 書きかけの自動保存（ページの編集画面にはある）
 *
 * @public
 */
import { computed, defineAsyncComponent, watch } from "vue";
import type * as Misskey from "calckey-js";
import MkButton from "@/components/MkButton.vue";
import MkInput from "@/components/form/input.vue";
import { fixMfmTime } from "@/scripts/preprocess";
import MkTextarea from "@/components/form/textarea.vue";
import MkSwitch from "@/components/form/switch.vue";
import FormSuspense from "@/components/form/suspense.vue";
import MkDriveFileThumbnail from "@/components/MkDriveFileThumbnail.vue";
import {
	filterVisualMedia,
	getPastedImages,
	hasDraggedFile,
	receiveDroppedImages,
	uploadImages,
} from "@/scripts/receive-images";
import * as os from "@/os";
import { useRouter } from "@/router";
import { definePageMetadata } from "@/scripts/page-metadata";
import { i18n } from "@/i18n";
import { $i } from "@/account";

type DriveFile = Misskey.entities.DriveFile;

const XDraggable = defineAsyncComponent(() => import("vuedraggable"));

/** 1 つの投稿に入れられるファイル数の上限（API の maxItems と同じ） */
const MAX_FILES = 32;

const router = useRouter();

const props = defineProps<{
	postId?: string;
}>();

const inputEl = $ref<HTMLInputElement | null>(null);
let init = $ref<(() => Promise<void>) | null>(null);
let files = $ref<DriveFile[]>([]);
let description = $ref<string | null>(null);
let title = $ref<string | null>(null);
let isSensitive = $ref(false);
let uploading = $ref(false);
let saving = $ref(false);
let draghover = $ref(false);

const hasRequired = $computed(
	() => files.length > 0 && (title ?? "").trim() !== ""
);
const canSave = $computed(() => hasRequired && !uploading && !saving);

//#region 画像の追加と削除

/** 重複と上限を超えた分を除いて、末尾に追加する */
function addFiles(added: DriveFile[]) {
	const ids = new Set(files.map((file) => file.id));
	const unique = added.filter((file) => {
		if (ids.has(file.id)) return false;
		ids.add(file.id);
		return true;
	});
	const room = MAX_FILES - files.length;
	if (unique.length > room) {
		os.alert({
			type: "warning",
			text: i18n.t("_gallery.tooManyFiles", { n: MAX_FILES }),
		});
	}
	files = [...files, ...unique.slice(0, room)];
}

/** アップロードが終わるまで保存を止め、結果を追加する */
async function addUploaded(uploads: Promise<DriveFile[]>) {
	uploading = true;
	try {
		addFiles(await uploads);
	} finally {
		uploading = false;
	}
}

function onFileSelected() {
	const selected = Array.from(inputEl?.files ?? []);
	// 同じファイルを選び直しても change が発火するように、選択を空に戻す
	if (inputEl) inputEl.value = "";
	if (selected.length > 0) {
		addUploaded(uploadImages(selected, filterVisualMedia));
	}
}

function onPaste(ev: ClipboardEvent) {
	const images = getPastedImages(ev);
	if (images.length === 0 || uploading) return;
	ev.preventDefault();
	addUploaded(uploadImages(images, filterVisualMedia));
}

function onDragover(ev: DragEvent) {
	if (uploading || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	draghover = true;
}

function onDragleave(ev: DragEvent) {
	// 子要素の上へ移っただけなら、受け取れる状態の表示を続ける
	const target = ev.currentTarget as HTMLElement;
	if (target.contains(ev.relatedTarget as Node | null)) return;
	draghover = false;
}

function onDrop(ev: DragEvent) {
	draghover = false;
	if (uploading || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	addUploaded(receiveDroppedImages(ev, filterVisualMedia));
}

async function chooseFromDrive() {
	const selected = (await os.selectDriveFile(true)) as DriveFile[];
	addFiles(filterVisualMedia(selected));
}

function remove(file: DriveFile) {
	files = files.filter((f) => f.id !== file.id);
}

/** 画像の説明（代替テキスト）を編集する */
function describe(file: DriveFile) {
	os.popup(
		defineAsyncComponent(() => import("@/components/MkMediaCaption.vue")),
		{
			title: i18n.ts.describeFile,
			input: {
				placeholder: i18n.ts.inputNewDescription,
				default: file.comment ?? "",
			},
			image: file,
		},
		{
			done: async (result) => {
				if (!result || result.canceled) return;
				const comment = result.result || null;
				await os.apiWithDialog("drive/files/update", {
					fileId: file.id,
					comment,
				});
				file.comment = comment;
			},
		},
		"closed"
	);
}

function openFileMenu(file: DriveFile, ev: MouseEvent) {
	os.popupMenu(
		[
			files[0]?.id !== file.id
				? {
						text: i18n.ts._gallery.makeCover,
						icon: "ph-star ph-bold ph-lg",
						action: () => {
							files = [
								file,
								...files.filter((f) => f.id !== file.id),
							];
						},
				  }
				: undefined,
			{
				text: i18n.ts.describeFile,
				icon: "ph-subtitles ph-bold ph-lg",
				action: () => describe(file),
			},
			{
				text: i18n.ts._gallery.removeFile,
				icon: "ph-x ph-bold ph-lg",
				action: () => remove(file),
			},
		],
		(ev.currentTarget ?? ev.target) as HTMLElement
	);
}

//#endregion

//#region 保存と削除

/** 入力欄を空にする */
function reset() {
	files = [];
	title = null;
	description = null;
	isSensitive = false;
}

async function save() {
	if (!canSave) return;
	const data = {
		title: title!.trim(),
		description: description ? fixMfmTime(description) : null,
		fileIds: files.map((file) => file.id),
		isSensitive,
	};

	saving = true;
	try {
		if (props.postId) {
			await os.apiWithDialog("gallery/posts/update", {
				postId: props.postId,
				...data,
			});
			router.push(`/gallery/${props.postId}`);
		} else {
			const created = await os.apiWithDialog(
				"gallery/posts/create",
				data
			);
			// NB: この画面は使い回されるため、空に戻さないと次の新規作成に前の内容が残る
			reset();
			router.push(`/gallery/${created.id}`);
		}
	} finally {
		saving = false;
	}
}

async function del() {
	const { canceled } = await os.confirm({
		type: "warning",
		text: i18n.t("removeAreYouSure", { x: title ?? "" }),
	});
	if (canceled) return;
	await os.apiWithDialog("gallery/posts/delete", {
		postId: props.postId,
	});
	router.push("/gallery");
}

//#endregion

async function load(postId: string | undefined) {
	reset();
	if (postId == null) return;

	const post = await os.api("gallery/posts/show", { postId });
	if (post.user.id !== $i?.id) {
		router.push(`/gallery/${postId}`);
		return;
	}
	files = post.files;
	title = post.title;
	description = post.description;
	isSensitive = post.isSensitive;
}

watch(
	() => props.postId,
	(postId) => {
		init = () => load(postId);
	},
	{ immediate: true }
);

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata(
	computed(() =>
		props.postId
			? {
					title: i18n.ts.edit,
					icon: "ph-pencil ph-bold ph-lg",
			  }
			: {
					title: i18n.ts.postToGallery,
					icon: "ph-pencil ph-bold ph-lg",
			  }
	)
);
</script>

<style lang="scss" scoped>
.gallery-edit {
	> .media {
		padding: 1rem;
		border: dashed 0.125rem var(--divider);
		border-radius: var(--radius);

		&.draghover {
			border-color: var(--accent);
			background: var(--accentedBg);
		}

		> .files {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
			gap: 0.5rem;
			margin-bottom: 1rem;

			> .file {
				position: relative;
				aspect-ratio: 1;
				border-radius: 0.375rem;
				overflow: hidden;
				background: var(--panel);
				cursor: move;

				> .thumbnail {
					display: block;
					width: 100%;
					height: 100%;
					cursor: inherit;

					&:focus-visible {
						outline: solid 0.125rem var(--accent);
						outline-offset: -0.125rem;
					}

					> .image {
						width: 100%;
						height: 100%;
					}
				}

				> .cover,
				> .described {
					position: absolute;
					padding: 0.125rem 0.5rem;
					border-radius: 0.25rem;
					font-size: 0.75em;
				}

				> .cover {
					top: 0.375rem;
					left: 0.375rem;
					background: var(--accent);
					color: var(--fgOnAccent);
					pointer-events: none;
				}

				> .described {
					bottom: 0.375rem;
					left: 0.375rem;
					background: rgba(0, 0, 0, 0.6);
					color: #fff;
				}

				> .remove {
					position: absolute;
					top: 0.25rem;
					right: 0.25rem;
					width: 2rem;
					height: 2rem;
					border-radius: 100%;
					background: rgba(0, 0, 0, 0.6);
					color: #fff;
				}
			}
		}

		> .add {
			text-align: center;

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

	> .submit {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;

		> .hint {
			font-size: 0.85em;
			opacity: 0.7;
		}

		> .delete {
			margin-left: auto;
		}
	}
}
</style>
