<template>
	<div class="_formRoot">
		<FormSuspense :p="init">
			<FormButton data-setting-key="addAccount" primary @click="addAccount"
				><i class="ph-plus ph-bold ph-lg"></i>
				{{ i18n.ts.addAccount }}</FormButton
			>

			<button
				v-for="entry in entries"
				:key="entry.id"
				class="_panel _button lcjjdxlm"
				@click="menu(entry, $event)"
			>
				<template v-if="entry.user">
					<div class="avatar">
						<MkAvatar
							:user="entry.user"
							class="avatar"
							disableLink
						/>
					</div>
					<div class="body">
						<div class="name">
							<MkUserName :user="entry.user" />
						</div>
						<div class="acct">
							<MkAcct :user="entry.user" />
						</div>
					</div>
				</template>
				<template v-else>
					<div class="avatar">
						<div class="avatar missing">
							<i class="ph-user-minus ph-bold ph-lg"></i>
						</div>
					</div>
					<div class="body">
						<div class="name">
							{{
								fetchFailed
									? i18n.ts.failedToFetchAccountInformation
									: i18n.ts.noSuchUser
							}}
						</div>
						<div class="acct">{{ entry.id }}</div>
					</div>
				</template>
			</button>
		</FormSuspense>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 設定 > アカウント（この端末に保存したアカウントの一覧と切り替え・削除）。
 *
 * @remarks
 * - 一覧の元は端末に保存したアカウント（{@link getAccounts}）で、表示用の
 *   ユーザー情報は `users/show` でまとめて取る。
 * - NB: 削除・凍結されたアカウントは `users/show` が返さない。その場合も
 *   一覧から消さずに「ユーザーが見つかりません」として表示し、端末から
 *   削除できるようにする（以前は表示されず、消す手段が無かった）。
 *
 * @internal
 */
import { defineAsyncComponent, ref } from "vue";
import FormSuspense from "@/components/form/suspense.vue";
import FormButton from "@/components/MkButton.vue";
import * as os from "@/os";
import {
	getAccounts,
	addAccount as addAccounts,
	removeAccount as _removeAccount,
	login,
	$i,
} from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";

/**
 * 一覧の 1 行分。
 *
 * @remarks
 * `user` が null のときは、削除・凍結などでユーザー情報を取れなかったことを表す。
 *
 * @internal
 */
type AccountEntry = {
	/** 端末に保存してあるアカウントの ID */
	id: string;
	/** 表示用のユーザー情報。取れなかった場合は null */
	user: any | null;
};

/** 現在ログイン中以外の、端末に保存したアカウントの一覧 */
const entries = ref<AccountEntry[]>([]);

/** ユーザー情報の取得（users/show）自体に失敗したか */
const fetchFailed = ref(false);

/**
 * 端末に保存したアカウントと、そのユーザー情報を読み込み直す。
 *
 * @remarks
 * FormSuspense が完了を待てるよう Promise を返す。
 *
 * @returns 読み込みの完了
 * @internal
 */
const init = async () => {
	const storedAccounts = (await getAccounts()).filter(
		(x) => x.id !== $i!.id,
	);

	let users: any[] = [];
	fetchFailed.value = false;
	if (storedAccounts.length > 0) {
		// NOTE: 取得に失敗しても一覧は出す。ここで止めると、端末からアカウントを
		// 消す手段まで無くなるため（失敗したことは各行の表示で分かるようにする）
		users = await os
			.api("users/show", {
				userIds: storedAccounts.map((x) => x.id),
			})
			.catch(() => {
				fetchFailed.value = true;
				return [];
			});
	}

	entries.value = storedAccounts.map((x) => ({
		id: x.id,
		user: users.find((u) => u.id === x.id) ?? null,
	}));
};

function menu(entry: AccountEntry, ev) {
	os.popupMenu(
		[
			// ユーザー情報が取れないアカウントには切り替えても使えないため、削除だけ出す
			...(entry.user
				? [
						{
							text: i18n.ts.switch,
							icon: "ph-swap ph-bold ph-lg",
							action: () => switchAccount(entry),
						},
				  ]
				: []),
			{
				text: i18n.ts.remove,
				icon: "ph-trash ph-bold ph-lg",
				danger: true,
				action: () => removeAccount(entry),
			},
		],
		ev.currentTarget ?? ev.target
	);
}

function addAccount(ev) {
	os.popupMenu(
		[
			{
				text: i18n.ts.existingAccount,
				action: () => {
					addExistingAccount();
				},
			},
			{
				text: i18n.ts.createAccount,
				action: () => {
					createAccount();
				},
			},
		],
		ev.currentTarget ?? ev.target
	);
}

async function removeAccount(entry: AccountEntry) {
	await _removeAccount(entry.id);
	// 削除しても一覧が残ったままだと消えていないように見えるため、画面からも外す
	entries.value = entries.value.filter((x) => x.id !== entry.id);
}

function addExistingAccount() {
	os.popup(
		defineAsyncComponent(() => import("@/components/MkSigninDialog.vue")),
		{},
		{
			done: (res) => {
				addAccounts(res.id, res.i);
				os.success();
			},
		},
		"closed"
	);
}

function createAccount() {
	os.popup(
		defineAsyncComponent(() => import("@/components/MkSignupDialog.vue")),
		{},
		{
			done: (res) => {
				addAccounts(res.id, res.i);
				switchAccountWithToken(res.i);
			},
		},
		"closed"
	);
}

async function switchAccount(entry: AccountEntry) {
	const fetchedAccounts = await getAccounts();
	const token = fetchedAccounts.find((x) => x.id === entry.id)?.token;
	if (token == null) return;
	switchAccountWithToken(token);
}

function switchAccountWithToken(token: string) {
	login(token);
}

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.accounts,
	icon: "ph-users ph-bold ph-lg",
});
</script>

<style lang="scss" scoped>
.lcjjdxlm {
	display: flex;
	padding: 1rem;
	width: 100%;
	text-align: unset;

	> .avatar {
		display: block;
		flex-shrink: 0;
		margin: 0 0.75rem 0 0;

		> .avatar {
			width: 3.125rem;
			height: 3.125rem;
		}

		// ユーザー情報が取れないアカウントのアイコンの代わり
		> .missing {
			display: flex;
			align-items: center;
			justify-content: center;
			border-radius: 100%;
			background: var(--panelHighlight);
			color: var(--fgTransparentWeak);
		}
	}

	> .body {
		display: flex;
		flex-direction: column;
		justify-content: center;
		width: calc(100% - 3.875rem);
		position: relative;

		> .name {
			font-weight: bold;
		}
	}
}
</style>
