<template>
	<MkStickyContainer>
		<template #header><MkPageHeader /></template>
		<MkSpacer :content-max="600" :margin-min="16" :margin-max="32">
			<div class="_formRoot">
				<div v-if="loading" class="_formBlock">{{ i18n.ts.loading }}</div>

				<div v-else-if="error" class="_formBlock">{{ error }}</div>

				<template v-else-if="request">
					<div class="_formBlock" :class="$style.status">
						<template v-if="request.status === 'awaitingReply'">
							<b>運営からメッセージが届いています。</b>
							下の返信欄から返信してください。返信するまで、審査は止まったままになります。
						</template>
						<template v-else>
							<b>審査中です。</b>
							結果はメールでお知らせします。
						</template>
					</div>

					<FormSection>
						<template #label>申請の内容</template>
						<div :class="$style.field">
							<div :class="$style.fieldLabel">ID</div>
							<div>@{{ request.username }}</div>
						</div>
						<div :class="$style.field">
							<div :class="$style.fieldLabel">メールアドレス</div>
							<div>{{ request.email }}</div>
						</div>
						<div v-if="request.selfIntroduction" :class="$style.field">
							<div :class="$style.fieldLabel">自分を示す情報</div>
							<div :class="$style.text">{{ request.selfIntroduction }}</div>
						</div>
						<div v-if="request.message" :class="$style.field">
							<div :class="$style.fieldLabel">運営へのメッセージ</div>
							<div :class="$style.text">{{ request.message }}</div>
						</div>
						<div :class="$style.note">申請の内容は、送信後は直せません。</div>
					</FormSection>

					<FormSection v-if="request.messages.length > 0">
						<template #label>やりとり</template>
						<div
							v-for="m in request.messages"
							:key="m.id"
							:class="[$style.message, m.sender === 'moderator' ? $style.fromModerator : $style.fromApplicant]"
						>
							<div :class="$style.messageHead">
								{{ m.sender === "moderator" ? "運営" : "あなた" }}・{{ formatDate(m.createdAt) }}
							</div>
							<div :class="$style.text">{{ m.text }}</div>
						</div>
					</FormSection>

					<template v-if="request.status === 'awaitingReply'">
						<MkTextarea v-model="replyText" class="_formBlock">
							<template #label>返信</template>
						</MkTextarea>
						<MkButton
							class="_formBlock"
							primary
							:disabled="replyText.trim() === '' || sending"
							@click="reply"
							>返信する</MkButton
						>
					</template>

					<MkButton class="_formBlock" danger :disabled="sending" @click="withdraw"
						>申請を取り下げる</MkButton
					>
				</template>
			</div>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 登録申請の状況確認ページ（`/signup-request/:key`）。申請者はアカウントを持たないので、メールのリンクの鍵で開く。
 *
 * @remarks
 * - 申請の内容は見せるだけで、直せない（D16）。
 * - 運営からメッセージが届いている（返信待ち）ときだけ返信欄を出す。返信すると審査待ちに戻る。
 * - 取り下げると申請は消え、ID も空く。
 * - 承認・却下・取り下げが済んだ申請は表示できない（サーバーが NO_SUCH_REQUEST を返す）。
 * - API はアカウントなしの private な口（`signup-request/*`）を使う。
 *
 * @internal
 */
import { onMounted } from "vue";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import MkButton from "@/components/MkButton.vue";
import MkTextarea from "@/components/form/textarea.vue";
import FormSection from "@/components/form/section.vue";

const props = defineProps<{
	/** 状況確認ページの鍵（key は Vue の予約語なので accessKey） */
	accessKey: string;
}>();

/** サーバーから返る申請の形 */
type SignupRequestView = {
	status: "pending" | "awaitingReply";
	username: string;
	email: string;
	selfIntroduction: string | null;
	message: string | null;
	submittedAt: string | null;
	messages: {
		id: string;
		createdAt: string;
		sender: "moderator" | "applicant";
		text: string;
	}[];
};

let request = $ref<SignupRequestView | null>(null);
let loading = $ref(true);
let error = $ref("");
let replyText = $ref("");
let sending = $ref(false);

/** 申請を読み直す */
async function load(): Promise<void> {
	loading = true;
	try {
		request = await os.api("signup-request/show", { key: props.accessKey }, undefined, true);
		error = "";
	} catch (err) {
		error = (err as { message?: string })?.message ?? i18n.ts.somethingHappened;
		request = null;
	} finally {
		loading = false;
	}
}

/** 運営からのメッセージに返信する */
async function reply(): Promise<void> {
	sending = true;
	try {
		await os.api("signup-request/reply", { key: props.accessKey, text: replyText }, undefined, true);
		replyText = "";
		os.success();
		await load();
	} catch (err) {
		os.alert({ type: "error", text: (err as { message?: string })?.message ?? i18n.ts.somethingHappened });
	} finally {
		sending = false;
	}
}

/** 申請を取り下げる */
async function withdraw(): Promise<void> {
	const { canceled } = await os.confirm({
		type: "warning",
		text: "申請を取り下げますか？申請の内容は消え、元に戻せません。",
	});
	if (canceled) return;
	sending = true;
	try {
		await os.api("signup-request/withdraw", { key: props.accessKey }, undefined, true);
		request = null;
		error = "申請を取り下げました。";
	} catch (err) {
		os.alert({ type: "error", text: (err as { message?: string })?.message ?? i18n.ts.somethingHappened });
	} finally {
		sending = false;
	}
}

/** 日時を見やすい形にする */
function formatDate(iso: string): string {
	return new Date(iso).toLocaleString("ja-JP", {
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

onMounted(load);

definePageMetadata({
	title: "登録申請の状況",
	icon: "ph-user-plus ph-bold ph-lg",
});
</script>

<style lang="scss" module>
.status {
	padding: 12px 14px;
	border-radius: 8px;
	background: var(--panel);
}

.field {
	margin-bottom: 12px;
}

.fieldLabel {
	font-size: 0.85em;
	opacity: 0.7;
}

.text {
	white-space: pre-wrap;
	word-break: break-word;
}

.note {
	font-size: 0.85em;
	opacity: 0.7;
}

.message {
	padding: 10px 12px;
	border-radius: 8px;
	margin-bottom: 8px;
}

.fromModerator {
	background: var(--accentedBg);
}

.fromApplicant {
	background: var(--panel);
}

.messageHead {
	font-size: 0.8em;
	opacity: 0.7;
	margin-bottom: 4px;
}
</style>
