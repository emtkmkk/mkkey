<template>
	<MkStickyContainer>
		<template #header>
			<MkPageHeader :display-back-button="true" />
		</template>
		<MkSpacer :content-max="800">
			<div :class="$style.filters">
				<button
					v-for="f in FILTERS"
					:key="f.key"
					class="_button"
					:class="[$style.filter, { [$style.filterOn]: filter === f.key }]"
					@click="filter = f.key"
				>
					{{ f.label }}<span v-if="countOf(f.key) > 0" :class="$style.count">{{ countOf(f.key) }}</span>
				</button>
				<MkButton inline :class="$style.reload" @click="load"><i class="ph-arrow-clockwise ph-bold"></i></MkButton>
			</div>

			<div v-if="loading" :class="$style.empty">読み込んでいます…</div>
			<div v-else-if="shown.length === 0" :class="$style.empty">申請はありません</div>
			<div v-else :class="$style.list">
				<div v-for="r in shown" :key="r.id" :class="$style.item">
					<div :class="$style.head">
						<span :class="$style.username">@{{ r.username }}</span>
						<span :class="[$style.tag, r.status === 'awaitingReply' ? $style.tagWait : $style.tagPending]">
							{{ r.status === "awaitingReply" ? "返信待ち" : "審査待ち" }}
						</span>
					</div>
					<div :class="$style.meta">
						申請：{{ formatDate(r.submittedAt ?? r.createdAt) }}・メール：@{{ r.emailDomain }}・IP：{{ r.ip ?? "不明" }}
					</div>

					<div v-if="r.selfIntroduction" :class="$style.field">
						<div :class="$style.fieldLabel">自分を示す情報</div>
						<Mfm :text="r.selfIntroduction" :plain="true" :nowrap="false" :class="$style.text" />
					</div>
					<div v-if="r.message" :class="$style.field">
						<div :class="$style.fieldLabel">運営へのメッセージ</div>
						<Mfm :text="r.message" :plain="true" :nowrap="false" :class="$style.text" />
					</div>

					<div v-if="r.messages.length > 0" :class="$style.field">
						<div :class="$style.fieldLabel">やりとり</div>
						<div
							v-for="m in r.messages"
							:key="m.id"
							:class="[$style.message, m.sender === 'moderator' ? $style.fromModerator : $style.fromApplicant]"
						>
							<div :class="$style.messageHead">
								{{ m.sender === "moderator" ? `運営（@${m.moderatorUsername ?? "不明"}）` : "申請者" }}・{{ formatDate(m.createdAt) }}
							</div>
							<div :class="$style.plain">{{ m.text }}</div>
						</div>
					</div>

					<div :class="$style.actions">
						<MkButton inline primary :disabled="busy.has(r.id)" @click="approve(r)">
							<i class="ph-check ph-bold"></i> 承認
						</MkButton>
						<MkButton inline :disabled="busy.has(r.id)" @click="sendMessage(r)">
							<i class="ph-chat-text ph-bold"></i> メッセージを送る
						</MkButton>
						<MkButton inline danger :disabled="busy.has(r.id)" @click="reject(r)">
							<i class="ph-x ph-bold"></i> 却下
						</MkButton>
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
 * 登録申請の審査画面（`/admin/signup-requests`）。管理者・モデレーター向け。
 *
 * @remarks
 * - 審査待ち・返信待ちの申請を、申請の古い順に並べる。メール確認前のものは出ない。
 * - 1 件ごとに、ID・申請日時・メールのドメイン・IP（D13）・自分を示す情報・メッセージ・やりとりを出す。
 * - 操作は 3 つ。
 *   - 承認：申請時の情報でアカウントを作り、申請者にメールで知らせる
 *   - メッセージを送る：書いた内容をそのままメールで送り、返信待ちにする（決まった依頼文はない。D23）
 *   - 却下：理由は任意（空ならメールに書かない。D18）。申請は消え、同じメールアドレスは 30 日間申請できない
 * - 申請者が書いた文は、リンクを押せるよう Mfm の plain で出す（装飾は効かない）。
 *
 * @internal
 */
import { computed, onMounted, reactive, ref } from "vue";
import MkButton from "@/components/MkButton.vue";
import * as os from "@/os";
import { definePageMetadata } from "@/scripts/page-metadata";

/** サーバーから返る申請の形（admin/signup-requests/list） */
type SignupRequestItem = {
	id: string;
	status: "pending" | "awaitingReply";
	username: string;
	emailDomain: string;
	ip: string | null;
	selfIntroduction: string | null;
	message: string | null;
	createdAt: string;
	submittedAt: string | null;
	messages: {
		id: string;
		createdAt: string;
		sender: "moderator" | "applicant";
		moderatorUsername: string | null;
		text: string;
	}[];
};

/** 絞り込みの種類 */
const FILTERS = [
	{ key: "pending", label: "審査待ち" },
	{ key: "awaitingReply", label: "返信待ち" },
	{ key: "all", label: "すべて" },
] as const;

const items = ref<SignupRequestItem[]>([]);
const loading = ref(true);
const filter = ref<(typeof FILTERS)[number]["key"]>("pending");
/** 操作中の申請（二重に押されないように） */
const busy = reactive(new Set<string>());

const shown = computed(() =>
	filter.value === "all"
		? items.value
		: items.value.filter((r) => r.status === filter.value),
);

/** 絞り込みごとの件数 */
function countOf(key: (typeof FILTERS)[number]["key"]): number {
	return key === "all"
		? items.value.length
		: items.value.filter((r) => r.status === key).length;
}

/** 一覧を読み直す */
async function load(): Promise<void> {
	loading.value = true;
	try {
		items.value = await os.api("admin/signup-requests/list", {});
	} finally {
		loading.value = false;
	}
}

/**
 * 申請 1 件への操作をまとめて行う（二重押しを防ぎ、終わったら一覧を読み直す）。
 *
 * @param r - 対象の申請
 * @param endpoint - 呼ぶ API
 * @param data - API に渡す値
 */
async function act(
	r: SignupRequestItem,
	endpoint: string,
	data: Record<string, unknown>,
): Promise<void> {
	busy.add(r.id);
	try {
		// 成功・失敗はダイアログで出す（失敗の理由はサーバーの日本語の説明）
		await os.apiWithDialog(endpoint, data);
	} catch {
		// エラーはダイアログで出ている
	} finally {
		busy.delete(r.id);
		await load();
	}
}

/** 承認する */
async function approve(r: SignupRequestItem): Promise<void> {
	const { canceled } = await os.confirm({
		type: "question",
		text: `@${r.username} の登録申請を承認して、アカウントを作りますか？`,
	});
	if (canceled) return;
	await act(r, "admin/signup-requests/approve", { id: r.id });
}

/** メッセージを送る（返信待ちにする） */
async function sendMessage(r: SignupRequestItem): Promise<void> {
	const { canceled, result } = await os.form(`@${r.username} にメッセージを送る`, {
		text: {
			type: "string",
			multiline: true,
			label: "メッセージ",
			description:
				"書いた内容が、そのままメールで届きます。送ると「返信待ち」になり、申請者が状況確認ページから返信すると「審査待ち」に戻ります。",
		},
	});
	const text: string = result?.text ?? "";
	if (canceled || text.trim() === "") return;
	await act(r, "admin/signup-requests/send-message", { id: r.id, text });
}

/** 却下する */
async function reject(r: SignupRequestItem): Promise<void> {
	const { canceled, result } = await os.form(`@${r.username} の登録申請を却下`, {
		reason: {
			type: "string",
			multiline: true,
			required: false,
			label: "理由",
			description:
				"書いた場合だけ、却下のメールに載ります。申請は消え、同じメールアドレスでは 30 日間申請できなくなります。",
		},
	});
	if (canceled) return;
	const reason: string = result?.reason ?? "";
	await act(r, "admin/signup-requests/reject", {
		id: r.id,
		reason: reason.trim() === "" ? null : reason,
	});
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
	title: "登録申請",
	icon: "ph-user-plus ph-bold ph-lg",
});
</script>

<style lang="scss" module>
.filters {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
	margin-bottom: 16px;
}

.filter {
	padding: 6px 12px;
	border-radius: 999px;
	background: var(--buttonBg);
}

.filterOn {
	background: var(--accent);
	color: var(--fgOnAccent);
}

.count {
	margin-left: 6px;
	font-weight: bold;
}

.reload {
	margin-left: auto;
}

.empty {
	padding: 32px;
	text-align: center;
	opacity: 0.7;
}

.list {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.item {
	padding: 14px 16px;
	border-radius: 10px;
	background: var(--panel);
}

.head {
	display: flex;
	align-items: center;
	gap: 8px;
}

.username {
	font-weight: bold;
	font-size: 1.1em;
}

.tag {
	font-size: 0.8em;
	padding: 2px 8px;
	border-radius: 999px;
}

.tagPending {
	background: var(--accentedBg);
}

.tagWait {
	background: var(--warn);
	color: #fff;
}

.meta {
	margin-top: 4px;
	font-size: 0.85em;
	opacity: 0.7;
}

.field {
	margin-top: 12px;
}

.fieldLabel {
	font-size: 0.85em;
	opacity: 0.7;
	margin-bottom: 2px;
}

.text,
.plain {
	white-space: pre-wrap;
	word-break: break-word;
}

.message {
	padding: 8px 10px;
	border-radius: 8px;
	margin-top: 6px;
}

.fromModerator {
	background: var(--accentedBg);
}

.fromApplicant {
	background: var(--bg);
}

.messageHead {
	font-size: 0.8em;
	opacity: 0.7;
	margin-bottom: 2px;
}

.actions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: 14px;
}
</style>
