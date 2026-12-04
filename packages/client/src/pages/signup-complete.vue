<template>
	<MkStickyContainer>
		<template #header><MkPageHeader /></template>
		<MkSpacer :content-max="500" :margin-min="16" :margin-max="32">
			<div class="_formRoot">
				<template v-if="state === 'processing'">
					<div class="_formBlock">{{ i18n.ts.processing }}</div>
				</template>

				<template v-else-if="state === 'submitted'">
					<div class="_formBlock">
						<b>登録申請を送信しました。</b>
					</div>
					<div class="_formBlock">
						ID「@{{ submittedUsername }}」で申請しました。審査の結果は、メールでお知らせします。
						申請の状況は下のページで確認できます（同じリンクをメールでも送りました）。
					</div>
					<MkButton class="_formBlock" primary link :to="statusPath"
						>申請の状況を見る</MkButton
					>
				</template>

				<template v-else-if="state === 'usernameTaken'">
					<div class="_formBlock">{{ errorMessage }}</div>
					<MkInput
						v-model="newUsername"
						class="_formBlock"
						type="text"
						pattern="^[a-zA-Z0-9_]{1,20}$"
						:spellcheck="false"
						@update:modelValue="onChangeUsername"
					>
						<template #label>新しい ID</template>
						<template #prefix>@</template>
						<template #caption>
							<span v-if="usernameState === 'ok'" style="color: var(--success)"
								>{{ i18n.ts.available }}</span
							>
							<span
								v-else-if="usernameState === 'unavailable'"
								style="color: var(--error)"
								>{{ i18n.ts.unavailable }}</span
							>
						</template>
					</MkInput>
					<MkButton
						class="_formBlock"
						primary
						:disabled="usernameState !== 'ok' || sending"
						@click="submit(newUsername)"
						>この ID で申請する</MkButton
					>
				</template>

				<template v-else-if="state === 'error'">
					<div class="_formBlock">{{ errorMessage }}</div>
				</template>
			</div>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 確認メールのリンク先（`/signup-complete/:code`）。
 *
 * @remarks
 * - メール必須の登録: 確認するとアカウントができ、そのままログインする（従来どおり）。
 * - 承認制の登録申請: 確認すると申請が審査待ちになる。状況確認ページへのボタンを出す。
 *   希望の ID がその間にほかの人に取られていたら（USERNAME_TAKEN）、別の ID を入れてもらってやり直す（D4）。
 * - 最初に「OK を押して確認を完了してください」と出してから API を呼ぶのは従来どおり
 *   （メールのリンクを自動で開くソフトに、確認を済まされないようにするため）。
 *
 * @internal
 */
import { onMounted } from "vue";
import * as os from "@/os";
import { login } from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import MkButton from "@/components/MkButton.vue";
import MkInput from "@/components/form/input.vue";

const props = defineProps<{
	code: string;
}>();

let state: "processing" | "submitted" | "usernameTaken" | "error" =
	$ref("processing");
let errorMessage = $ref("");
let submittedUsername = $ref("");
let statusPath = $ref("");
let newUsername = $ref("");
let usernameState: null | "ok" | "unavailable" = $ref(null);
let sending = $ref(false);

/**
 * 確認を送る。承認制なら申請が送られ、そうでなければログインする。
 *
 * @param username - ID を入れ直したときの新しい ID
 */
async function submit(username?: string): Promise<void> {
	sending = true;
	try {
		// エラーはこの画面に出すので、トーストは出さない
		const res = await os.api(
			"signup-pending",
			{
				code: props.code,
				...(username ? { username } : {}),
			},
			undefined,
			true,
		);
		if (res?.signupRequest) {
			submittedUsername = res.signupRequest.username;
			statusPath = `/signup-request/${res.signupRequest.accessKey}`;
			state = "submitted";
			return;
		}
		login(res.i, "/");
	} catch (err) {
		const e = err as { code?: string; message?: string };
		errorMessage = e?.message ?? i18n.ts.somethingHappened;
		state = e?.code === "USERNAME_TAKEN" ? "usernameTaken" : "error";
	} finally {
		sending = false;
	}
}

/** 入れ直した ID が空いているかを確かめる */
function onChangeUsername(): void {
	usernameState = null;
	if (!/^[a-zA-Z0-9_]{1,20}$/.test(newUsername)) return;
	os.api("username/available", { username: newUsername })
		.then((r) => {
			usernameState = r.available ? "ok" : "unavailable";
		})
		.catch(() => {
			usernameState = "unavailable";
		});
}

onMounted(async () => {
	await os.alert({
		type: "info",
		text: i18n.t("clickToFinishEmailVerification", { ok: i18n.ts.gotIt }),
	});
	await submit();
});

definePageMetadata({
	title: i18n.ts.signup,
	icon: "ph-user ph-bold ph-lg",
});
</script>
