<template>
	<MkStickyContainer>
		<template #header
			><MkPageHeader
				v-model:tab="tab"
				:actions="headerActions"
				:tabs="headerTabs"
		/></template>
		<MkSpacer v-if="choosingKind" :content-max="700">
			<XDraftBanner
				v-if="restorableDraft"
				:draft="restorableDraft"
				@restore="restoreDraft"
				@discard="discardDraft"
			/>
			<XKindPicker @choose="startWith" />
		</MkSpacer>
		<MkSpacer v-else :content-max="700">
			<XDraftBanner
				v-if="restorableDraft"
				:draft="restorableDraft"
				:page-updated-at="pageUpdatedAt"
				@restore="restoreDraft"
				@discard="discardDraft"
			/>
			<div class="jqqmcavi">
				<MkButton
					v-if="!readonly"
					inline
					primary
					:disabled="pendingImageUploads > 0"
					@click="save"
					><i class="ph-floppy-disk-back ph-bold ph-lg"></i>
					{{ i18n.ts.save }}</MkButton
				>
				<MkButton
					v-if="pageId"
					inline
					link
					:to="`/@${author.username}/pages/${currentName}`"
					><i class="ph-arrow-square-out ph-bold ph-lg"></i>
					{{ i18n.ts._pages.viewPage }}</MkButton
				>
				<MkButton
					v-if="pageId && !readonly"
					v-tooltip="i18n.ts.other"
					inline
					class="more"
					:aria-label="i18n.ts.other"
					@click="openPageMenu"
					><i class="ph-dots-three ph-bold ph-lg"></i
				></MkButton>
				<span v-if="!readonly && !isPublic" class="status">
					<i class="ph-lock ph-bold"></i>
					{{ i18n.ts._pages.notPublic }}
				</span>
				<span v-if="draftStatus === 'saved'" class="status">
					<i class="ph-check ph-bold"></i>
					{{ i18n.ts._pages._draft.saved }}
				</span>
				<span v-else-if="draftStatus === 'failed'" class="status error">
					<i class="ph-warning-circle ph-bold"></i>
					{{ i18n.ts._pages._draft.failed }}
				</span>
			</div>

			<!-- アップロード中に他のタブへ移っても結果を反映できるよう、破棄せず隠すだけにする -->
			<div
				v-show="tab === 'contents'"
				class="article"
				@dragover="onDragover"
				@drop="onDrop"
			>
				<input
					v-model="title"
					class="title"
					type="text"
					maxlength="256"
					:placeholder="i18n.ts._pages.titlePlaceholder"
					:aria-label="i18n.ts._pages.title"
					:readonly="readonly"
				/>
				<XBlocks
					:key="contentKey"
					v-model="content"
					:hpml="hpml"
					:readonly="readonly"
				/>
			</div>

			<div v-if="tab === 'settings'" class="_formRoot">
				<FormSection>
					<template #label>{{
						i18n.ts._pages._settings.basic
					}}</template>
					<!-- Play モードには本文タブが無いので、タイトルをここで編集する -->
					<MkInput
						v-if="isPlayMode"
						v-model="title"
						class="_formBlock"
						maxlength="256"
						:readonly="readonly"
					>
						<template #label>{{ i18n.ts._pages.title }}</template>
					</MkInput>

					<MkSwitch
						v-model="isPublic"
						class="_formBlock"
						:disabled="readonly"
					>
						{{ i18n.ts.public }}
						<template #caption>{{
							i18n.ts._pages._settings.publicDescription
						}}</template>
					</MkSwitch>

					<MkInput
						v-model="name"
						maxlength="256"
						class="_formBlock"
						:readonly="readonly"
					>
						<template #label>{{ i18n.ts._pages.url }}</template>
						<template #caption
							><span class="pageUrl"
								>{{ url }}/@{{ author.username }}/pages/{{
									name
								}}</span
							></template
						>
					</MkInput>

					<MkInput
						v-model="summary"
						maxlength="256"
						class="_formBlock"
						:readonly="readonly"
					>
						<template #label>{{ i18n.ts._pages.summary }}</template>
						<template #caption>{{
							i18n.ts._pages.summaryDescription
						}}</template>
					</MkInput>
				</FormSection>

				<FormSection>
					<template #label>{{
						i18n.ts._pages._settings.look
					}}</template>
					<div class="eyeCatch _formBlock">
						<div class="label">
							{{ i18n.ts._pages._settings.eyeCatch }}
						</div>
						<img
							v-if="eyeCatchingImage"
							:src="eyeCatchingImage.url"
							:alt="
								eyeCatchingImage.comment ??
								eyeCatchingImage.name
							"
						/>
						<div v-if="!readonly" class="buttons">
							<MkButton inline @click="setEyeCatchingImage"
								><i class="ph-image ph-bold ph-lg"></i>
								{{
									eyeCatchingImageId
										? i18n.ts._pages.changeImage
										: i18n.ts._pages.eyeCatchingImageSet
								}}</MkButton
							>
							<MkButton
								v-if="eyeCatchingImageId"
								inline
								@click="removeEyeCatchingImage()"
								><i class="ph-trash ph-bold ph-lg"></i>
								{{
									i18n.ts._pages.eyeCatchingImageRemove
								}}</MkButton
							>
						</div>
						<div class="caption">
							{{ i18n.ts._pages._settings.eyeCatchDescription }}
						</div>
					</div>

					<MkSelect
						v-if="!isPlayMode"
						v-model="font"
						class="_formBlock"
						:disabled="readonly"
					>
						<template #label>{{ i18n.ts._pages.font }}</template>
						<option value="sans-serif">
							{{ i18n.ts._pages.fontSansSerif }}
						</option>
						<option value="serif">
							{{ i18n.ts._pages.fontSerif }}
						</option>
					</MkSelect>

					<MkSwitch
						v-model="alignCenter"
						class="_formBlock"
						:disabled="readonly"
						>{{ i18n.ts._pages.alignCenter }}</MkSwitch
					>
				</FormSection>

				<FormSection>
					<template #label>{{
						i18n.ts._pages._kinds.dynamic
					}}</template>
					<MkSwitch
						class="_formBlock"
						:model-value="showAdvanced"
						:disabled="readonly || usesAdvanced"
						@update:model-value="(v) => (advancedEnabled = v)"
					>
						{{ i18n.ts._pages.advanced }}
						<template #caption>{{
							usesAdvanced
								? i18n.ts._pages._settings.advancedInUse
								: i18n.ts._pages.advancedDescription
						}}</template>
					</MkSwitch>

					<MkSwitch
						v-if="showAdvanced"
						class="_formBlock"
						:model-value="isPlayMode"
						:disabled="readonly"
						@update:model-value="onPlayModeToggle"
					>
						{{ i18n.ts._pages.playMode.enable }}
						<template #caption>{{
							i18n.ts._pages.playMode.enableDescription
						}}</template>
					</MkSwitch>
				</FormSection>
			</div>

			<div v-else-if="previewPage" class="preview _panel">
				<h1>{{ previewPage.title }}</h1>
				<XPage :page="previewPage" />
			</div>

			<div v-else-if="tab === 'variables'">
				<div class="qmuvgica">
					<p class="hint">
						{{ i18n.ts._pages.variablesDescription }}
					</p>
					<XDraggable
						v-show="variables.length > 0"
						v-model="variables"
						tag="div"
						class="variables"
						item-key="name"
						handle=".drag-handle"
						:group="{ name: 'variables' }"
						:disabled="readonly"
						animation="150"
						swap-threshold="0.5"
					>
						<template #item="{ element }">
							<XVariable
								:model-value="element"
								:removable="!readonly"
								:hpml="hpml"
								:name="element.name"
								:title="element.name"
								:draggable="!readonly"
								@remove="() => removeVariable(element)"
							/>
						</template>
					</XDraggable>

					<MkButton
						v-if="!readonly"
						class="add"
						@click="addVariable()"
						><i class="ph-plus ph-bold ph-lg"></i>
						{{ i18n.ts._pages.addVariable }}</MkButton
					>
				</div>
			</div>

			<div v-else-if="tab === 'script'">
				<div class="play-script-editor">
					<div
						v-if="!readonly && isPlayMode"
						class="play-mode-actions _gap"
					>
						<MkButton inline @click="insertPlayPreset()">
							<i class="ph-code ph-bold ph-lg"></i>
							{{ i18n.ts._pages.playMode.insertPreset }}
						</MkButton>
						<MkButton inline primary @click="previewPlayScript()">
							<i class="ph-play ph-bold ph-lg"></i>
							{{ i18n.ts._pages.playMode.preview }}
						</MkButton>
					</div>
					<p v-if="isPlayMode" class="play-mode-hint">
						{{ i18n.ts._pages.playMode.hint }}
					</p>
					<MkTextarea
						v-model="script"
						class="script"
						code
						tall
						:spellcheck="false"
						:readonly="readonly"
					/>
					<div
						v-if="isPlayMode && previewRoot"
						class="play-preview _panel _gap"
					>
						<h3>{{ i18n.ts._pages.playMode.previewTitle }}</h3>
						<div
							class="play-preview-root iroscrza asui-play-root"
							:class="{ center: alignCenter }"
						>
							<MkAsUi
								:component="previewRoot"
								:components="previewComponents"
								:align="alignCenter ? 'center' : 'left'"
							/>
						</div>
					</div>
				</div>
			</div>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ページの作成・編集画面。他の人のページのソース表示（閲覧専用）も兼ねる。
 *
 * @remarks
 * 新規作成では、最初に記事・動的なページ・Play のどれを作るかを選ぶ。
 * 記事では「本文」タブだけで完結させ、変数とスクリプトは動的なページのときに表示する。
 * どちらで始めても、ページ設定の「変数・スクリプトを使う」で切り替えられる。
 *
 * @internal
 */
import {
	computed,
	defineAsyncComponent,
	onDeactivated,
	onMounted,
	onUnmounted,
	provide,
	watch,
} from "vue";
import { v4 as uuid } from "uuid";
import XVariable from "./page-editor.script-block.vue";
import XBlocks from "./page-editor.blocks.vue";
import XDraftBanner from "./page-editor.draft-banner.vue";
import {
	loadPageDraft,
	removePageDraft,
	savePageDraft,
} from "./page-editor.drafts";
import type { PageDraft } from "./page-editor.drafts";
import XKindPicker from "./page-editor.kind-picker.vue";
import {
	createBlock,
	fillMissingChildren,
	fixBlockTimes,
	hasDynamicBlock,
	showAdvancedKey,
} from "./page-editor.block-types";
import type { PageKind } from "./page-editor.block-types";
import { pageFilesKey } from "./page-editor.images";
import {
	hasDraggedFile,
	pendingImageUploads,
	receiveDroppedImages,
} from "@/scripts/receive-images";
import XPage from "@/components/page/page.vue";
import MkTextarea from "@/components/form/textarea.vue";
import MkButton from "@/components/MkButton.vue";
import MkSelect from "@/components/form/select.vue";
import MkSwitch from "@/components/form/switch.vue";
import MkInput from "@/components/form/input.vue";
import FormSection from "@/components/form/section.vue";
import MkAsUi from "@/components/MkAsUi.vue";
import { blockDefs } from "@/scripts/hpml/index";
import { HpmlTypeChecker } from "@/scripts/hpml/type-checker";
import { url } from "@/config";
import { collectPageVars } from "@/scripts/collect-page-vars";
import { isPagePlayMode } from "@/scripts/aiscript/page-mode";
import {
	abortPlayScript,
	createPlayScriptContext,
	runPlayScript,
} from "@/scripts/aiscript/play-runner";
import * as os from "@/os";
import { selectFile } from "@/scripts/select-file";
import { mainRouter } from "@/router";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import { $i } from "@/account";

const XDraggable = defineAsyncComponent(() =>
	import("vuedraggable").then((x) => x.default)
);

const props = defineProps<{
	initPageId?: string;
	initPageName?: string;
	initUser?: string;
}>();

let tab = $ref("contents");
let author = $ref($i);
let readonly = $ref(false);
let page = $ref(null);
let pageId = $ref(null);
let currentName = $ref(null);
let title = $ref("");
let summary = $ref(null);
let name = $ref(Date.now().toString());
let eyeCatchingImage = $ref(null);
let eyeCatchingImageId = $ref(null);
let font = $ref("sans-serif");
let content = $ref([]);
let alignCenter = $ref(false);
let isPublic = $ref(true);
let variables = $ref([]);
let hpml = $ref(null);
let script = $ref("");

/** content 空 + script ありで Play モード */
const isPlayMode = $computed(() => isPagePlayMode({ content, script }));

//#region ページの種類

/** 種類を選んでいる途中か。既存のページを開いたときは選ばない。 */
let choosingKind = $ref(props.initPageId == null && props.initPageName == null);

let advancedEnabled = $ref(false);

/** このページが動的な機能を使っているか。使っている間は隠せないようにする。 */
const usesAdvanced = $computed(
	() =>
		variables.length > 0 ||
		(script ?? "").trim() !== "" ||
		hasDynamicBlock(content)
);

const showAdvanced = $computed(
	() => readonly || advancedEnabled || usesAdvanced
);
provide(
	showAdvancedKey,
	computed(() => showAdvanced)
);

/** 選んだ種類に合わせて、編集画面の最初の状態を整える */
function startWith(kind: PageKind) {
	advancedEnabled = kind !== "article";
	if (kind === "play") {
		startPlayMode();
		tab = "script";
	}
	choosingKind = false;
	// 種類を選んだだけの状態は、書きかけとして扱わない
	savedJson = serialize();
}

//#endregion

//#region 本文のメディアとプレビュー

/** 本文で使っている画像・動画・音声。各メディアブロックが読み込み時に追加する。 */
const pageFiles = new Map<string, any>();
provide(pageFilesKey, pageFiles);

/** 保存前の内容から組み立てた、表示用のページ。プレビュー中だけ作る。 */
const previewPage = $computed(() =>
	tab === "preview"
		? {
				...getSaveOptions(),
				id: pageId ?? "preview",
				user: author,
				attachedFiles: Array.from(pageFiles.values()),
		  }
		: null
);

/**
 * ブロックの外にファイルを落とした場合の受け取り
 *
 * @remarks
 * NOTE: 何もしないとブラウザがそのファイルを開き、書きかけの内容が失われる。
 */
function onDragover(ev: DragEvent) {
	if (readonly || !hasDraggedFile(ev)) return;
	ev.preventDefault();
}

async function onDrop(ev: DragEvent) {
	if (readonly || !hasDraggedFile(ev)) return;
	ev.preventDefault();
	const files = await receiveDroppedImages(ev);
	for (const file of files) pageFiles.set(file.id, file);
	content = [
		...content,
		...files.map((file) => createBlock("image", { fileId: file.id })),
	];
}

//#endregion

/** Play モードプレビュー用コンテキスト */
const previewCtx = createPlayScriptContext();
const previewRoot = $computed(() => previewCtx.root.value);
const previewComponents = $computed(() => previewCtx.components.value);

onUnmounted(() => {
	abortPlayScript(previewCtx);
});

/** Misskey Play 互換の最小プリセット */
const PLAY_SCRIPT_PRESET = `/// @ 0.16.0

Ui:render([
	Ui:C:container({
		align: "center"
		children: [
			Ui:C:text({ text: "Hello, Play!" })
			Ui:C:button({
				text: "更新"
				primary: true
				onClick: @() {
					Ui:render([
						Ui:C:text({ text: "ボタンが押されました" })
					])
				}
			})
		]
	})
])
`;

async function switchToPlayMode() {
	const { canceled } = await os.confirm({
		type: "warning",
		text: i18n.ts._pages.playMode.switchToPlayConfirm,
	});
	if (canceled) return;

	startPlayMode();
}

/** ブロックと変数を空にし、スクリプトだけで作る状態にする */
function startPlayMode() {
	content = [];
	variables = [];
	// Play モードは Misskey Play に合わせてデフォルト中央寄せ
	alignCenter = true;
	if (!script.trim()) {
		script = PLAY_SCRIPT_PRESET;
	}
}

async function switchToBlockMode() {
	const { canceled } = await os.confirm({
		type: "info",
		text: i18n.ts._pages.playMode.switchToBlockConfirm,
	});
	if (canceled) return;

	content = [createBlock("text")];
}

async function onPlayModeToggle(enabled: boolean): Promise<void> {
	if (enabled) {
		await switchToPlayMode();
	} else {
		await switchToBlockMode();
	}
}

function insertPlayPreset() {
	script = PLAY_SCRIPT_PRESET;
}

async function previewPlayScript() {
	if (!script.trim()) return;
	try {
		await runPlayScript(script, previewCtx, {
			storageKey: `pages:preview:${pageId ?? "new"}`,
			thisId: pageId ?? "preview",
			thisUrl: `${url}/@${author?.username ?? "user"}/pages/${name}`,
			token: $i?.token,
		});
	} catch (err: any) {
		os.alert({
			type: "error",
			text: err.message ?? String(err),
		});
	}
}

provide(
	"readonly",
	computed(() => readonly)
);
provide("getScriptBlockList", getScriptBlockList);

watch($$(eyeCatchingImageId), async () => {
	if (eyeCatchingImageId == null) {
		eyeCatchingImage = null;
	} else {
		eyeCatchingImage = await os.api("drive/files/show", {
			fileId: eyeCatchingImageId,
		});
	}
});

function getSaveOptions() {
	return {
		title: title.trim(),
		name: name.trim(),
		summary: summary,
		font: font,
		script: script,
		alignCenter: alignCenter,
		isPublic: isPublic,
		content: content,
		variables: variables,
		eyeCatchingImageId: eyeCatchingImageId,
	};
}

//#region 書きかけの自動保存

/** 最後の変更から、書きかけを保存するまでの時間（ミリ秒） */
const DRAFT_SAVE_DELAY_MS = 1000;

/** サーバーに保存済みの内容。読み込みが終わるまでと、ページを削除した後は null */
let savedJson: string | null = null;
let pageUpdatedAt = $ref<string | null>(null);
let draftTimer: number | null = null;
/** 前回の書きかけ。復元するか破棄するまで案内を出す。 */
let restorableDraft = $ref<PageDraft | null>(null);
let draftStatus = $ref<"saved" | "failed" | null>(null);
/** 復元時にブロックの編集欄を作り直し、古い表示を残さないためのキー */
let contentKey = $ref(0);

function serialize(): string {
	return JSON.stringify(getSaveOptions());
}

function cancelDraftTimer() {
	if (draftTimer != null) window.clearTimeout(draftTimer);
	draftTimer = null;
}

/** 今の内容を書きかけとして保存する。サーバーと同じ内容なら、書きかけは残さない。 */
async function writeDraft() {
	cancelDraftTimer();
	if (savedJson == null || readonly) return;

	const json = serialize();
	try {
		if (json !== savedJson) {
			await savePageDraft(pageId, {
				savedAt: new Date().toISOString(),
				basePageUpdatedAt: pageUpdatedAt,
				advanced: advancedEnabled,
				json,
			});
			draftStatus = "saved";
		} else if (restorableDraft) {
			// 変更を元に戻しただけなら、まだ復元していない前回の書きかけを残す
			// NB: IndexedDB は Vue の Proxy を保存できないため、普通のオブジェクトに写す
			await savePageDraft(pageId, { ...restorableDraft });
			draftStatus = null;
		} else {
			await removePageDraft(pageId);
			draftStatus = null;
		}
	} catch (err) {
		console.error("Failed to save page draft", err);
		draftStatus = "failed";
	}
}

/** 画面を離れるときに、まだ保存していない変更があればすぐ保存する */
function flushDraft() {
	if (draftTimer != null) writeDraft();
}

watch(
	() => (readonly ? null : serialize()),
	() => {
		if (savedJson == null || readonly) return;
		cancelDraftTimer();
		draftTimer = window.setTimeout(writeDraft, DRAFT_SAVE_DELAY_MS);
	}
);

/** 前回の書きかけがあれば、復元の案内を出す */
async function findDraft() {
	const draft = await loadPageDraft(pageId);
	if (draft == null) return;
	if (draft.json === savedJson) {
		removePageDraft(pageId);
	} else {
		restorableDraft = draft;
	}
}

async function restoreDraft() {
	if (restorableDraft == null) return;
	if (!choosingKind && serialize() !== savedJson) {
		const { canceled } = await os.confirm({
			type: "warning",
			text: i18n.ts._pages._draft.restoreConfirm,
		});
		if (canceled || restorableDraft == null) return;
	}

	const options = JSON.parse(restorableDraft.json);
	title = options.title;
	name = options.name;
	summary = options.summary;
	font = options.font;
	script = options.script;
	alignCenter = options.alignCenter;
	isPublic = options.isPublic;
	content = options.content;
	variables = options.variables;
	eyeCatchingImageId = options.eyeCatchingImageId;
	advancedEnabled = restorableDraft.advanced;

	restorableDraft = null;
	contentKey++;
	choosingKind = false;
	tab = isPlayMode ? "script" : "contents";
}

function discardDraft() {
	restorableDraft = null;
	// 今の内容に変更があればそれを残し、無ければ前回の書きかけを消す
	writeDraft();
}

onMounted(() => window.addEventListener("pagehide", flushDraft));
// NOTE: ページは KeepAlive で残るため、別の画面へ移っても unmount されないことがある
onDeactivated(flushDraft);
onUnmounted(() => {
	window.removeEventListener("pagehide", flushDraft);
	flushDraft();
});

//#endregion

/**
 * 新規作成の画面を最初の状態に戻す
 *
 * @remarks
 * NB: 作成後もこの画面はキャッシュに残る。戻しておかないと、次に「ページの作成」を
 * 開いたときに前のページが表示され、保存すると上書きしてしまう。
 */
function resetToNew() {
	cancelDraftTimer();
	savedJson = null;
	tab = "contents";
	title = "";
	summary = null;
	name = Date.now().toString();
	eyeCatchingImageId = null;
	font = "sans-serif";
	content = [createBlock("text")];
	alignCenter = false;
	isPublic = true;
	variables = [];
	script = "";
	advancedEnabled = false;
	restorableDraft = null;
	draftStatus = null;
	contentKey++;
	choosingKind = true;
	savedJson = serialize();
}

function save() {
	// ファイルが抜けたまま保存されないよう、アップロードの完了を待ってもらう
	if (pendingImageUploads.value > 0) {
		os.alert({ type: "info", text: i18n.ts._pages.waitForUpload });
		return;
	}

	const options = getSaveOptions();
	// URL の区切りに使われる文字が入ると、保存できても開けないページになる
	if (options.name === "" || /[\/?#%\\]/.test(options.name)) {
		tab = "settings";
		os.alert({
			type: "error",
			title: i18n.ts._pages.invalidNameTitle,
			text: i18n.ts._pages.invalidNameText,
		});
		return;
	}
	const sentJson = JSON.stringify(options);
	options.content = fixBlockTimes(options.content);

	const onError = (err) => {
		if (err.id === "3d81ceae-475f-4600-b2a8-2bc116157532") {
			if (err.info.param === "name") {
				os.alert({
					type: "error",
					title: i18n.ts._pages.invalidNameTitle,
					text: i18n.ts._pages.invalidNameText,
				});
			}
		} else if (err.code === "NAME_ALREADY_EXISTS") {
			os.alert({
				type: "error",
				text: i18n.ts._pages.nameAlreadyExists,
			});
		} else {
			os.alert({
				type: "error",
				text: err.message ?? String(err),
			});
		}
	};

	if (pageId) {
		options.pageId = pageId;
		os.api("pages/update", options)
			.then((updated) => {
				currentName = options.name;
				// 送信中に書き足した分があれば、書きかけとして残る
				savedJson = sentJson;
				pageUpdatedAt = updated.updatedAt;
				restorableDraft = null;
				writeDraft();
				os.alert({
					type: "success",
					text: i18n.ts._pages.updated,
				});
			})
			.catch(onError);
	} else {
		os.api("pages/create", options)
			.then(async (created) => {
				cancelDraftTimer();
				await removePageDraft(null);
				// 送信中に書き足した分は、作成されたページの書きかけとして引き継ぐ
				const json = serialize();
				if (json !== sentJson) {
					await savePageDraft(created.id, {
						savedAt: new Date().toISOString(),
						basePageUpdatedAt: created.updatedAt,
						advanced: advancedEnabled,
						json,
					}).catch((err) => console.error(err));
				}
				resetToNew();
				os.alert({
					type: "success",
					text: i18n.ts._pages.created,
				});
				mainRouter.push(`/pages/edit/${created.id}`);
			})
			.catch(onError);
	}
}

function del() {
	os.confirm({
		type: "warning",
		text: i18n.t("removeAreYouSure", { x: title.trim() }),
	}).then(({ canceled }) => {
		if (canceled) return;
		os.api("pages/delete", {
			pageId: pageId,
		}).then(() => {
			cancelDraftTimer();
			savedJson = null;
			removePageDraft(pageId);
			os.alert({
				type: "success",
				text: i18n.ts._pages.deleted,
			});
			mainRouter.push("/pages");
		});
	});
}

function duplicate() {
	// NB: 元のページの編集画面はキャッシュに残るので、入力中の内容は書き換えない
	const options = getSaveOptions();
	options.title = `${options.title} - copy`;
	options.name = `${options.name}-copy`;
	options.content = fixBlockTimes(options.content);
	os.api("pages/create", options).then((created) => {
		os.alert({
			type: "success",
			text: i18n.ts._pages.created,
		});
		mainRouter.push(`/pages/edit/${created.id}`);
	});
}

function openPageMenu(ev: MouseEvent) {
	os.popupMenu(
		[
			{
				text: i18n.ts.duplicate,
				icon: "ph-clipboard-text ph-bold ph-lg",
				action: duplicate,
			},
			{
				text: i18n.ts.delete,
				icon: "ph-trash ph-bold ph-lg",
				danger: true,
				action: del,
			},
		],
		(ev.currentTarget ?? ev.target) as HTMLElement
	);
}

async function addVariable() {
	let { canceled, result: name } = await os.inputText({
		title: i18n.ts._pages.enterVariableName,
	});
	if (canceled) return;

	name = name?.trim();
	if (!name) return;

	if (hpml.isUsedName(name)) {
		os.alert({
			type: "error",
			text: i18n.ts._pages.variableNameIsAlreadyUsed,
		});
		return;
	}

	const id = uuid();
	variables.push({ id, name, type: null });
}

function removeVariable(v) {
	variables = variables.filter((x) => x.name !== v.name);
}

function getScriptBlockList(type: string = null) {
	const list = [];

	const blocks = blockDefs.filter(
		(block) =>
			type == null ||
			block.out == null ||
			block.out === type ||
			typeof block.out === "number"
	);

	for (const block of blocks) {
		const category = list.find((x) => x.category === block.category);
		if (category) {
			category.items.push({
				value: block.type,
				text: i18n.t(`_pages.script.blocks.${block.type}`),
			});
		} else {
			list.push({
				category: block.category,
				label: i18n.t(`_pages.script.categories.${block.category}`),
				items: [
					{
						value: block.type,
						text: i18n.t(`_pages.script.blocks.${block.type}`),
					},
				],
			});
		}
	}

	const userFns = variables.filter((x) => x.type === "fn");
	if (userFns.length > 0) {
		list.unshift({
			label: i18n.t("_pages.script.categories.fn"),
			items: userFns.map((v) => ({
				value: `fn:${v.name}`,
				text: v.name,
			})),
		});
	}

	return list;
}

function setEyeCatchingImage(img) {
	selectFile(img.currentTarget ?? img.target, null).then((file) => {
		eyeCatchingImageId = file.id;
	});
}

function removeEyeCatchingImage() {
	eyeCatchingImageId = null;
}

async function init() {
	hpml = new HpmlTypeChecker();

	watch(
		$$(variables),
		() => {
			hpml.variables = variables;
		},
		{ deep: true }
	);

	watch(
		$$(content),
		() => {
			hpml.pageVars = collectPageVars(content);
		},
		{ deep: true }
	);

	if (props.initPageId) {
		page = await os.api("pages/show", {
			pageId: props.initPageId,
		});
		// 他の人のページは保存できないので、最初から閲覧専用で開く
		readonly = page.userId !== $i?.id;
	} else if (props.initPageName && props.initUser) {
		page = await os.api("pages/show", {
			name: props.initPageName,
			username: props.initUser,
		});
		readonly = true;
	}

	if (page) {
		author = page.user;
		for (const file of page.attachedFiles) pageFiles.set(file.id, file);
		pageId = page.id;
		title = page.title;
		name = page.name;
		currentName = page.name;
		summary = page.summary;
		font = page.font;
		script = page.script;
		alignCenter = page.alignCenter;
		isPublic = page.isPublic;
		fillMissingChildren(page.content);
		content = page.content;
		pageUpdatedAt = page.updatedAt;
		variables = page.variables;
		eyeCatchingImageId = page.eyeCatchingImageId;
		if (isPlayMode) tab = "script";
	} else {
		content = [createBlock("text")];
	}

	if (!readonly) {
		savedJson = serialize();
		await findDraft();
	}
}

init();

const headerActions = $computed(() =>
	readonly || choosingKind
		? []
		: [
				{
					icon: "ph-floppy-disk-back ph-bold ph-lg",
					text: i18n.ts.save,
					handler: save,
				},
		  ]
);

const headerTabs = $computed(() => (choosingKind ? [] : getTabs()));

const getTabs = () => [
	...(isPlayMode
		? []
		: [
				{
					key: "contents",
					title: i18n.ts._pages.body,
					icon: "ph-article ph-bold ph-lg",
				},
		  ]),
	{
		key: "settings",
		title: i18n.ts._pages.pageSetting,
		icon: "ph-gear-six ph-bold ph-lg",
	},
	...(isPlayMode
		? []
		: [
				{
					key: "preview",
					title: i18n.ts.preview,
					icon: "ph-eye ph-bold ph-lg",
				},
		  ]),
	...(showAdvanced && !isPlayMode
		? [
				{
					key: "variables",
					title: i18n.ts._pages.variables,
					icon: "ph-magic-wand ph-bold ph-lg",
				},
		  ]
		: []),
	...(showAdvanced
		? [
				{
					key: "script",
					title: i18n.ts.script,
					icon: "ph-code ph-bold ph-lg",
				},
		  ]
		: []),
];

definePageMetadata(
	computed(() => {
		let title = i18n.ts._pages.newPage;
		if (props.initPageId) {
			title = i18n.ts._pages.editPage;
		} else if (props.initPageName && props.initUser) {
			title = i18n.ts._pages.readPage;
		}
		return {
			title: title,
			icon: "ph-pencil ph-bold ph-lg",
		};
	})
);
</script>

<style lang="scss" scoped>
.jqqmcavi {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	margin-bottom: 1rem;

	> .more {
		min-width: 0;
	}

	> .status {
		font-size: 0.85em;
		opacity: 0.7;

		&.error {
			color: var(--error);
			opacity: 1;
		}
	}
}

.article {
	> .title {
		display: block;
		box-sizing: border-box;
		width: 100%;
		margin-bottom: 0.5rem;
		padding: 0.5rem 0;
		border: none;
		border-bottom: solid 0.0625rem var(--divider);
		outline: none;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 1.6em;
		font-weight: bold;

		&:focus {
			border-bottom-color: var(--accent);
		}
	}
}

.preview {
	padding: 1.5rem;

	> h1 {
		margin: 0 0 1rem 0;
		font-size: 1.6em;
	}
}

.pageUrl {
	overflow-wrap: anywhere;
}

.eyeCatch {
	> .label {
		padding-bottom: 0.5rem;
		font-size: 0.85em;
	}

	> img {
		display: block;
		max-width: 100%;
		max-height: 20rem;
		margin-bottom: 0.5rem;
		border-radius: 0.5rem;
	}

	> .buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	> .caption {
		padding-top: 0.5rem;
		font-size: 0.85em;
		color: var(--fgTransparentWeak);
	}
}

.qmuvgica {
	> .hint {
		margin: 0 0 1rem 0;
		font-size: 0.875rem;
		opacity: 0.8;
	}

	> .variables {
		margin-bottom: 1rem;
	}

	> .add {
		margin-bottom: 1rem;
	}
}

.play-script-editor {
	// 長いスクリプトを、狭い枠の中でスクロールせずに書けるようにする
	> .script ::v-deep(textarea) {
		min-height: 60vh;
	}

	> .play-mode-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}

	> .play-mode-hint {
		margin: 0 0 0.75rem 0;
		font-size: 0.875rem;
		opacity: 0.8;
	}

	> .play-preview {
		margin-top: 1rem;
		padding: 1rem;

		> h3 {
			margin: 0 0 0.75rem 0;
			font-size: 0.95rem;
		}

		> .play-preview-root {
			display: flex;
			flex-direction: column;
			gap: 0.75rem;
			width: 100%;

			&.center {
				text-align: center;
			}
		}
	}
}
</style>
