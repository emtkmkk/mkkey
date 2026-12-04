<template>
	<div class="_formRoot">
		<FormButton data-setting-key="notificationSetting" class="_formBlock" @click="configure"
			><template #icon><i class="ph-gear-six ph-bold ph-lg"></i></template
			>{{ i18n.ts.notificationSetting }}</FormButton
		>
		<FormSwitch data-setting-key="enableAntennaTab" v-model="enableAntennaTab">
			<template #label
				>{{ i18n.ts.enableAntennaTab
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></template
			>
		</FormSwitch>
		<FormSwitch data-setting-key="disableRequestNotification" v-model="disableRequestNotification">
			<template #label
				>{{ i18n.ts.disableRequestNotification
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span></template
			>
		</FormSwitch>
		<FormSection>
			<FormButton data-setting-key="markAsReadAllNotifications"
				class="_formBlock"
				@click="readAllNotifications"
				>{{ i18n.ts.markAsReadAllNotifications }}</FormButton
			>
			<FormButton data-setting-key="markAsReadAllUnreadNotes" class="_formBlock" @click="readAllUnreadNotes">{{
				i18n.ts.markAsReadAllUnreadNotes
			}}</FormButton>
			<FormButton data-setting-key="markAsReadAllTalkMessages" class="_formBlock" @click="readAllMessagingMessages">{{
				i18n.ts.markAsReadAllTalkMessages
			}}</FormButton>
		</FormSection>
		<FormSection data-setting-key="pushNotification">
			<template #label>{{ i18n.ts.pushNotification }}</template>

			<div class="_gaps_m">
				<MkPushNotificationAllowButton ref="allowButton" />
				<FormSwitch data-setting-label="画面を開いている間はこの端末で通知を表示しない" data-setting-key="suppressPushWhenForeground" v-model="suppressPushWhenForeground">
					<template #label
						>画面を開いている間はこの端末で通知を表示しない</template
					>
					<template #caption
						>オンにすると、タブを表示中は OS の通知の代わりにアプリ内トーストで知らせます。</template
					>
				</FormSwitch>
				<FormButton
					class="_formBlock"
					:disabled="!pushRegistrationInServer"
					@click="sendTestPush"
				>
					テスト通知を送る
				</FormButton>
			</div>
		</FormSection>
		<FormSection v-if="developer">
			<template #label>【dev】プッシュ通知ログ</template>
			<div class="_gaps_s">
				<FormButton class="_formBlock" :disabled="loadingLog" @click="loadPushLog">
					ログを更新
				</FormButton>
				<div v-if="pushLogs.length === 0" class="_caption">
					ログはありません
				</div>
				<div
					v-for="(entry, i) in pushLogs"
					:key="i"
					class="_monospace"
					style="font-size: 0.85em; word-break: break-all"
				>
					{{ formatLogEntry(entry) }}
				</div>
			</div>
		</FormSection>
		<FormSection data-setting-key="serviceWorker">
			<template #label>{{ i18n.ts.serviceWorker }}</template>

			<div class="_gaps_s">
				<div class="_caption">
					{{ i18n.ts.clientVersion }}: {{ clientVersion }}
				</div>
				<div class="_caption">
					{{ i18n.ts.serviceWorkerVersion }}:
					{{ swVersion ?? i18n.ts.serviceWorkerVersionUnknown }}
					<span
						v-if="swVersion != null && swVersion === clientVersion"
						class="_color"
						style="color: var(--success)"
					>
						({{ i18n.ts.serviceWorkerVersionMatched }})
					</span>
				</div>
				<div
					v-if="swVersion != null && swVersion !== clientVersion"
					class="_caption"
					style="color: var(--warn)"
				>
					{{ i18n.ts.serviceWorkerVersionOutOfDate }}
				</div>
				<FormButton
					class="_formBlock"
					:disabled="updatingSw"
					@click="handleUpdateServiceWorker"
				>
					{{ i18n.ts.updateServiceWorker }}
				</FormButton>
				<FormButton
					v-if="swVersion != null && swVersion !== clientVersion"
					class="_formBlock"
					@click="reloadPage"
				>
					{{ i18n.ts.reloadPage }}
				</FormButton>
			</div>
		</FormSection>
		<FormSection>
			<FormLink data-setting-key="webhook" data-setting-label="Webhookによる通知の受け取り設定 (Discordなど)" to="/settings/webhook" class="_formBlock"
				><template #icon
					><i class="ph-lightning ph-bold ph-lg"></i></template
				>Webhookによる通知の受け取り設定 (Discordなど)<span
					v-if="showMkkeySettingTips"
					class="_beta"
					>{{ i18n.ts.mkkey }}</span
				></FormLink
			>
		</FormSection>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 通知設定ページ。プッシュ通知・Service Worker 版数・既読操作を提供する。
 *
 * @public
 */
import { defineAsyncComponent, onMounted, watch } from "vue";
import { notificationTypes } from "calckey-js";
import FormButton from "@/components/MkButton.vue";
import FormLink from "@/components/form/link.vue";
import FormSection from "@/components/form/section.vue";
import FormSwitch from "@/components/form/switch.vue";
import * as os from "@/os";
import { $i } from "@/account";
import { i18n } from "@/i18n";
import { version as clientVersion } from "@/config";
import { definePageMetadata } from "@/scripts/page-metadata";
import { defaultStore } from "@/store";
import MkPushNotificationAllowButton from "@/components/MkPushNotificationAllowButton.vue";
import {
	buildMutingNotificationTypes,
	getConfigurableNotificationTypes,
} from "@/scripts/experimental-notification-types";
import {
	fetchSwVersion,
	updateServiceWorker,
} from "@/scripts/sw-version";

let allowButton =
	$shallowRef<InstanceType<typeof MkPushNotificationAllowButton>>();
const pushRegistrationInServer = $computed(
	() => allowButton?.pushRegistrationInServer,
);

const developer = $computed(defaultStore.makeGetterSetter("developer"));
const enableAntennaTab = $computed(
	defaultStore.makeGetterSetter("enableAntennaTab"),
);
const disableRequestNotification = $computed(
	defaultStore.makeGetterSetter("disableRequestNotification"),
);
const showMkkeySettingTips = $computed(
	defaultStore.makeGetterSetter("showMkkeySettingTips"),
);
const suppressPushWhenForeground = $computed(
	defaultStore.makeGetterSetter("suppressPushWhenForeground"),
);

let pushLogs = $ref<
	Array<{
		at: number;
		kind: string;
		type?: string;
		event?: string;
		cause?: string;
		endpointHash?: string;
		ok?: boolean;
		statusCode?: number;
		errorMsg?: string;
		durationMs?: number;
		reason?: string;
	}>
>([]);
let loadingLog = $ref(false);
let swVersion = $ref<string | null>(null);
let updatingSw = $ref(false);

async function refreshSwVersion() {
	swVersion = await fetchSwVersion();
}

async function handleUpdateServiceWorker() {
	updatingSw = true;
	try {
		const result = await updateServiceWorker();
		await refreshSwVersion();

		if (result === "no-sw") {
			os.alert({
				type: "warning",
				text: i18n.ts.serviceWorkerNotRegistered,
			});
			return;
		}

		os.toast(
			result === "updated"
				? i18n.ts.serviceWorkerUpdated
				: i18n.ts.serviceWorkerNoUpdate,
		);
	} finally {
		updatingSw = false;
	}
}

function reloadPage() {
	location.reload();
}

async function readAllUnreadNotes() {
	await os.api("i/read-all-unread-notes");
}

async function readAllMessagingMessages() {
	await os.api("i/read-all-messaging-messages");
}

async function readAllNotifications() {
	await os.api("notifications/mark-all-as-read");
}

async function sendTestPush() {
	const res = await os.apiWithDialog("i/test-push-notification", {});
	if (res.ok) {
		os.toast("テスト通知を送信しました");
		if (developer) await loadPushLog();
	} else {
		os.alert({
			type: "warning",
			text: "プッシュ通知の購読が登録されていません",
		});
	}
}

async function loadPushLog() {
	loadingLog = true;
	try {
		pushLogs = await os.api("i/push-log", { limit: 50 });
	} catch {
		pushLogs = [];
	} finally {
		loadingLog = false;
	}
}

/** skip 理由の表示ラベル。バックエンドの PushSkipReason と対応させること */
const skipReasonLabels: Record<string, string> = {
	"read-sync": "既読同期のため送信対象外",
	"push-muted": "プッシュミュート中",
	"vapid-disabled": "Service Worker / VAPID が無効",
	"no-subscriptions": "購読が登録されていない",
	"already-read": "3秒以内に既読になった",
	"not-deliverable": "ミュート・サスペンドのため配信対象外",
};

function formatLogEntry(entry: (typeof pushLogs)[number]): string {
	const time = new Date(entry.at).toLocaleString();
	if (entry.kind === "subscription") {
		return `${time} [購読] ${entry.event} (${entry.cause}) ${entry.endpointHash ?? ""}`;
	}
	if (entry.kind === "skip") {
		const label = skipReasonLabels[entry.reason ?? ""] ?? entry.reason ?? "";
		return `${time} [未送信] ${entry.type ?? ""} ${label}`;
	}
	const duration = entry.durationMs != null ? ` ${entry.durationMs}ms` : "";
	return `${time} [送信] ${entry.type} ok=${entry.ok} status=${entry.statusCode ?? "-"}${duration} ${entry.endpointHash ?? ""} ${entry.errorMsg ?? ""}`;
}

function configure() {
	const visibleTypes = getConfigurableNotificationTypes(developer);
	const includingTypes = visibleTypes.filter(
		(x) => !$i!.mutingNotificationTypes.includes(x),
	);
	os.popup(
		defineAsyncComponent(
			() => import("@/components/MkNotificationSettingWindow.vue"),
		),
		{
			includingTypes,
			configurableTypes: visibleTypes,
			showGlobalToggle: false,
		},
		{
			done: async (res) => {
				const { includingTypes: value } = res;
				await os
					.apiWithDialog("i/update", {
						mutingNotificationTypes: buildMutingNotificationTypes(
							developer,
							value ?? [],
							$i!.mutingNotificationTypes,
						),
					})
					.then((i) => {
						$i!.mutingNotificationTypes = i.mutingNotificationTypes;
					});
			},
		},
		"closed",
	);
}

watch(
	() => developer,
	(v) => {
		if (v) void loadPushLog();
	},
	{ immediate: true },
);

onMounted(() => {
	void refreshSwVersion();
});

definePageMetadata({
	title: i18n.ts.notifications,
	icon: "ph-bell ph-bold ph-lg",
});
</script>
