<template>
	<div class="_formRoot">
		<FormSection>
			<template #label></template>
			<FormRadios data-setting-key="showLocalPostsInTimeline" v-if="!instance.disableLocalTimeline" v-model="showLocalPostsInTimeline" class="_formBlock">
				<template #label>{{ i18n.ts.showLocalPosts }}</template>
				<option value="home">
					<i class="ph-handshake ph-bold ph-lg" />
					{{ i18n.ts.homeTimeline }}
				</option>
				<option value="social">
					<i class="ph-house ph-bold ph-lg" />
					{{ i18n.ts.socialTimeline }}
				</option>
				<option value="both">
					<i class="ph-house ph-bold ph-lg" />
					<i class="ph-handshake ph-bold ph-lg" />
					{{ i18n.ts.bothTimeline }}
				</option>
				<option value="none">
					{{ i18n.ts.hidden }}
				</option>
			</FormRadios>
			<FormRadios data-setting-key="showLocalPostsInTimeline" v-else v-model="showLocalPostsInTimeline" class="_formBlock">
				<template #label>{{ i18n.ts.showLocalPosts }}</template>
				<option value="social">
					<i class="ph-house ph-bold ph-lg" />
					{{ i18n.ts.socialTimeline }}
				</option>
				<option value="none">
					{{ i18n.ts.hidden }}
				</option>
			</FormRadios>
			<FormSwitch data-setting-key="hiddenLTL" :disabled="instance.disableLocalTimeline" v-model="hiddenLTL" class="_formBlock"
				>{{ i18n.ts.hiddenLTL
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="blockPostPublic"
				v-model="blockPostPublic"
				v-if="hiddenLTL"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.blockPostPublic
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span
				><template #caption
					>{{ i18n.ts.blockPostPublicDescription
					}}{{ i18n.ts.hiddenLTLDescription }}</template
				></FormSwitch
			>
			<FormSwitch data-setting-key="hiddenGTL" :disabled="instance.disableGlobalTimeline" v-model="hiddenGTL" class="_formBlock"
				>{{ i18n.ts.hiddenGTL
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSelect data-setting-key="thirdTimelineType" v-model="thirdTimelineType" class="_formBlock">
				<template #label
					>{{ i18n.ts.thirdTimelineType
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></template
				>
				<option value="media">{{ i18n.ts._timelines.media }}</option>
				<option value="spotlight">
					{{ i18n.ts._timelines.spotlight }}
				</option>
				<option value="list">{{ i18n.ts._timelines.list }}</option>
				<option value="antenna">
					{{ i18n.ts._timelines.antenna }}
				</option>
				<option value="hidden">{{ i18n.ts.hidden }}</option>
			</FormSelect>
			<FormInput data-setting-key="thirdTimelineListId"
				v-if="['list', 'antenna'].includes(thirdTimelineType)"
				v-model="thirdTimelineListId"
				class="_formBlock"
				:small="true"
				:placeholder="`リスト / アンテナの内部ID (10文字)`"
				:manualSave="true"
				style="margin: 0 0 !important"
			>
				<template #label
					>{{ i18n.ts.thirdTimelineListId
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></template
				>
			</FormInput>
			<!--<FormSelect v-if="!['classic', 'deck'].includes(ui)" v-model="fourthTimelineType" class="_formBlock">
				<template #label>{{ i18n.ts.fourthTimelineType }}<span v-if="showMkkeySettingTips" class="_beta">{{ i18n.ts.mkkey }}</span></template>
				<option value="media">{{ i18n.ts._timelines.media }}</option>
				<option value="spotlight">{{ i18n.ts._timelines.spotlight }}</option>
				<option value="list">{{ i18n.ts._timelines.list }}</option>
				<option value="antenna">{{ i18n.ts._timelines.antenna }}</option>
				<option value="hidden">{{ i18n.ts.hidden }}</option>
			</FormSelect>
			<FormInput
				v-if="['list', 'antenna'].includes(fourthTimelineType)"
				v-model="fourthTimelineListId"
				class="_formBlock"
				:small="true"
				:placeholder="`リスト / アンテナの内部ID (10文字)`"
				style="margin: 0 0 !important"
			>
				<template #label>{{ i18n.ts.fourthTimelineListId }}<span v-if="showMkkeySettingTips" class="_beta">{{ i18n.ts.mkkey }}</span></template>
			</FormInput>-->
			<div class="timelineButtonGroupLabel _formBlock">
				{{ i18n.ts.timelineHeaderButtons }}
			</div>
			<FormSwitch data-setting-key="showListButton"
				v-model="showListButton"
				class="_formBlock"
				:disabled="!isTimelineHeaderButtonsAvailable"
			>
				<span class="timelineButtonSwitchLabel"
					><i class="ph-list-bullets ph-bold ph-lg"></i
					><span>{{ i18n.ts.timelineListButton }}</span
					><span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></span
				>
			</FormSwitch>
			<FormSwitch data-setting-key="showAntennaButton"
				v-model="showAntennaButton"
				class="_formBlock"
				:disabled="!isTimelineHeaderButtonsAvailable"
			>
				<span class="timelineButtonSwitchLabel"
					><i class="ph-flying-saucer ph-bold ph-lg"></i
					><span>{{ i18n.ts.timelineAntennaButton }}</span
					><span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></span
				>
			</FormSwitch>
			<FormSwitch data-setting-key="showTimeTravelButton"
				v-model="showTimeTravelButton"
				class="_formBlock"
				:disabled="!isTimelineHeaderButtonsAvailable"
			>
				<span class="timelineButtonSwitchLabel"
					><i class="ph-calendar-blank ph-bold ph-lg"></i
					><span>{{ i18n.ts.timelineTimeTravelButton }}</span
					><span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></span
				>
			</FormSwitch>
			<FormSwitch data-setting-key="showTlReloadButton"
				v-model="showTlReloadButton"
				class="_formBlock"
				:disabled="!isTimelineHeaderButtonsAvailable"
			>
				<span class="timelineButtonSwitchLabel"
					><i class="ph-arrows-clockwise ph-bold ph-lg"></i
					><span>{{ i18n.ts.timelineReloadButton }}</span
					><span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></span
				>
			</FormSwitch>
			<FormSwitch data-setting-key="showFixedPostForm" v-model="showFixedPostForm" class="_formBlock">{{
				i18n.ts.showFixedPostForm
			}}</FormSwitch>
			<FormSwitch data-setting-key="recentRenoteHidden" v-model="recentRenoteHidden" class="_formBlock"
				>{{ i18n.ts.recentRenoteHidden
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="reactedRenoteHidden" v-model="reactedRenoteHidden" class="_formBlock"
				>{{ i18n.ts.reactedRenoteHidden
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="showLocalTimelineBelowPublic"
				v-model="showLocalTimelineBelowPublic"
				:disabled="instance.disableLocalTimeline"
				class="_formBlock"
				>{{ i18n.ts.showLocalTimelineBelowPublic
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="delayPostHidden" v-model="delayPostHidden" class="_formBlock"
				>{{ i18n.ts.delayPostHidden
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="localShowRenote"
				v-model="localShowRenote"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.localShowRenote
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="remoteShowRenote"
				v-model="remoteShowRenote"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.remoteShowRenote
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="showSelfRenoteToHome"
				v-model="showSelfRenoteToHome"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.showSelfRenoteToHome
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="showTimelineReplies"
				v-model="showTimelineReplies"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.flagShowTimelineReplies
				}}<template #caption
					>{{ i18n.ts.flagShowTimelineRepliesDescription }}
					{{ i18n.ts.reflectMayTakeTime }}</template
				></FormSwitch>
			<FormSwitch data-setting-key="showWarnedUsersInPublicTimeline"
				v-model="showWarnedUsersInPublicTimeline"
				class="_formBlock"
				@update:modelValue="saveModerationTimelinePrefs()"
				>{{ i18n.ts.showWarnedUsersInPublicTimeline
				}}</FormSwitch>
			<FormSwitch data-setting-key="receiveReactionsFromNonFollowedWarnedUsers"
				v-model="receiveReactionsFromNonFollowedWarnedUsers"
				class="_formBlock"
				@update:modelValue="saveModerationTimelinePrefs()"
				>{{ i18n.ts.receiveReactionsFromNonFollowedWarnedUsers
				}}</FormSwitch>
				<FormSelect data-setting-key="showPublicTimelineReplyMode" v-model="showPublicTimelineReplyMode" class="_formBlock">
					<template #label>{{ i18n.ts.showPublicTimelineReplyMode }}</template>
					<option value="all">{{ i18n.ts._replyMode.all }}</option>
					<option value="notBotOnly">{{ i18n.ts._replyMode.notBotOnly }}</option>
					<option value="personalOnly">{{ i18n.ts._replyMode.personalOnly }}</option>
				</FormSelect>

			<FormSelect data-setting-key="nsfw" v-model="nsfw" class="_formBlock">
				<template #label>{{ i18n.ts.nsfw }}</template>
				<option value="respect">{{ i18n.ts._nsfw.respect }}</option>
				<option value="ignore">{{ i18n.ts._nsfw.ignore }}</option>
				<option value="force">{{ i18n.ts._nsfw.force }}</option>
				<option value="toCW">{{ i18n.ts._nsfw.toCW }}</option>
			</FormSelect>
			<FormSwitch data-setting-key="openPopupNsfwToCarrior" v-model="openPopupNsfwToCarrior" :disabled="!supportAutoDataSaver" class="_formBlock"
				>{{ i18n.ts.openPopupNsfwToCarrior
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="noteAllCw" v-model="noteAllCw" class="_formBlock"
				>{{ i18n.ts.noteAllCw
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
			<FormSwitch data-setting-key="showRemoteEmojiTimeline"
				:model-value="showRemoteEmojiTimeline"
				class="_formBlock"
				@update:modelValue="onUpdateShowRemoteEmojiTimeline"
				>{{ i18n.ts.showRemoteEmojiTimeline
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></FormSwitch
			>
		</FormSection>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * タイムラインの種類、表示対象、操作ボタンを管理するページ。
 *
 * @remarks
 * 設定検索は各操作部品の `data-setting-key` を使って、該当項目へ移動し強調する。
 *
 * @see {@link defaultStore}
 * @internal
 */
import { ref, computed, watch } from "vue";
import FormButton from "@/components/MkButton.vue";
import FormLink from "@/components/form/link.vue";
import FormSection from "@/components/form/section.vue";
import FormSwitch from "@/components/form/switch.vue";
import FormInput from "@/components/form/input.vue";
import FormSelect from "@/components/form/select.vue";
import FormRadios from "@/components/form/radios.vue";
import FormRange from "@/components/form/range.vue";
import MkLink from "@/components/MkLink.vue";
import * as os from "@/os";
import { $i, refreshAccount } from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import { defaultStore } from "@/store";
import { unisonReload } from "@/scripts/unison-reload";
import { useIsMobile } from "@/scripts/use-is-mobile";
import { instance } from "@/instance";
import { isSupportNavigatorConnection } from "@/scripts/datasaver";
import { ui } from "@/config";

const DESKTOP_THRESHOLD = 1100;

const isDesktop = ref(window.innerWidth >= DESKTOP_THRESHOLD);
const isMobile = useIsMobile();

const supportAutoDataSaver = computed(() => isSupportNavigatorConnection());
const showLocalPostsInTimeline = computed(
	defaultStore.makeGetterSetter("showLocalPostsInTimeline")
);
const developer = computed(defaultStore.makeGetterSetter("developer"));
const showMkkeySettingTips = computed(
	defaultStore.makeGetterSetter("showMkkeySettingTips")
);
const isTimelineHeaderButtonsAvailable = computed(
	() => ui === null || ui === "default"
);
const showListButton = computed(
	defaultStore.makeGetterSetter("showListButton")
);
const showAntennaButton = computed(
	defaultStore.makeGetterSetter("showAntennaButton")
);
const showTimeTravelButton = computed(
	defaultStore.makeGetterSetter("showTimeTravelButton")
);
const showTlReloadButton = computed(
	defaultStore.makeGetterSetter("showTlReloadButton")
);
const showFixedPostForm = computed(
	defaultStore.makeGetterSetter("showFixedPostForm")
);
const nsfw = computed(defaultStore.makeGetterSetter("nsfw"));
const openPopupNsfwToCarrior = computed(defaultStore.makeGetterSetter("openPopupNsfwToCarrior"));
const recentRenoteHidden = $computed(
	defaultStore.makeGetterSetter("recentRenoteHidden")
);
const reactedRenoteHidden = $computed(
	defaultStore.makeGetterSetter("reactedRenoteHidden")
);
const delayPostHidden = computed(
	defaultStore.makeGetterSetter("delayPostHidden")
);
const noteAllCw = $computed(defaultStore.makeGetterSetter("noteAllCw"));
const showRemoteEmojiTimeline = $computed(
	defaultStore.makeGetterSetter("showRemoteEmojiTimeline")
);
const thirdTimelineType = $computed(
	defaultStore.makeGetterSetter("thirdTimelineType")
);
const thirdTimelineListId = $computed(
	defaultStore.makeGetterSetter("thirdTimelineListId")
);
const fourthTimelineType = $computed(
	defaultStore.makeGetterSetter("fourthTimelineType")
);
const fourthTimelineListId = $computed(
	defaultStore.makeGetterSetter("fourthTimelineListId")
);
const hiddenLTL = $computed(defaultStore.makeGetterSetter("hiddenLTL"));
const hiddenGTL = $computed(defaultStore.makeGetterSetter("hiddenGTL"));
const showLocalTimelineBelowPublic = $computed(
	defaultStore.makeGetterSetter("showLocalTimelineBelowPublic")
);
const showPublicTimelineReplyMode = $computed(
	defaultStore.makeGetterSetter("showPublicTimelineReplyMode")
);
let localShowRenote = $ref($i.localShowRenote);
let remoteShowRenote = $ref($i.remoteShowRenote);
let showSelfRenoteToHome = $ref($i.showSelfRenoteToHome);
let showTimelineReplies = $ref($i.showTimelineReplies);
let blockPostPublic = $ref($i.blockPostPublic);
/** 公開TLで警告ユーザのノートを閲覧者として含める（サーバ既定 false・省略時は false） */
let showWarnedUsersInPublicTimeline = $ref(
	$i.showWarnedUsersInPublicTimeline === true,
);
/** 自分のノートで、フォローしていない警告ユーザからのリアクションを受け入れる */
let receiveReactionsFromNonFollowedWarnedUsers = $ref(
	$i.receiveReactionsFromNonFollowedWarnedUsers === true,
);

function save() {
	os.api("i/update", {
		localShowRenote: !!localShowRenote,
		remoteShowRenote: !!remoteShowRenote,
		showSelfRenoteToHome: !!showSelfRenoteToHome,
		showTimelineReplies: !!showTimelineReplies,
		blockPostPublic: !!blockPostPublic,
	});
}

async function saveModerationTimelinePrefs() {
	await os.api("i/update", {
		showWarnedUsersInPublicTimeline: !!showWarnedUsersInPublicTimeline,
		receiveReactionsFromNonFollowedWarnedUsers:
			!!receiveReactionsFromNonFollowedWarnedUsers,
	});
	await refreshAccount();
}

async function onUpdateShowRemoteEmojiTimeline(value: boolean) {
	if (!value) {
		showRemoteEmojiTimeline = false;
		return;
	}

	const { canceled } = await os.confirm({
		type: "warning",
		text: i18n.ts.showRemoteEmojiTimelineConfirm,
	});

	if (canceled) return;
	showRemoteEmojiTimeline = true;
}

async function reloadAsk() {
	const { canceled } = await os.confirm({
		type: "info",
		text: i18n.ts.reloadToApplySetting,
	});
	if (canceled) return;

	unisonReload();
}

watch(
	[showLocalPostsInTimeline, delayPostHidden, showLocalTimelineBelowPublic],
	async () => {
		await reloadAsk();
	}
);

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.timeline,
	icon: "ph-list-dashes ph-bold ph-lg",
});
</script>

<style lang="scss" scoped>
.timelineButtonSwitchLabel {
	display: inline-flex;
	align-items: center;
	gap: 0.5rem;
}

.timelineButtonGroupLabel {
	font-weight: 700;
	color: var(--fg);
	margin-top: 0.5rem;
}
</style>
