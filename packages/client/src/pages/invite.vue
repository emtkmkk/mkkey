<template>
	<MkStickyContainer>
		<template #header><MkPageHeader /></template>
		<MkSpacer :content-max="500" :margin-min="16" :margin-max="32">
			<div v-if="$i" class="_formRoot">
				<div class="_formBlock">
					すでにログインしています。招待 URL で新しいアカウントを作るには、ログアウトしてからこのページを開いてください。
				</div>
			</div>
			<div v-else-if="done" class="_formRoot">
				<div class="_formBlock">
					確認メールを送りました。メールのリンクを開くと、登録が完了します。
				</div>
			</div>
			<XSignup
				v-else
				:invitation-code="code"
				:auto-set="true"
				@signup-email-pending="done = true"
			/>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 招待 URL のページ（`/invite/:code`）。
 *
 * @remarks
 * - URL の招待コードが入った状態で登録フォーム（MkSignup）を出す。コードの入力欄はない（D19）。
 * - 承認制のサーバーでも、ここからの登録は審査なし（D3）。
 * - すでに配った招待コードも、この URL の形にすれば使える。
 * - コードが正しいかは、送信したときにサーバーが確かめる（間違っていればフォームでエラーになる）。
 * - 登録が済むとそのままログインする（`auto-set`）。メール確認が要るときは、案内だけを出す。
 *
 * @internal
 */
import XSignup from "@/components/MkSignup.vue";
import { $i } from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";

const props = defineProps<{
	/** 招待コード */
	code: string;
}>();

/** 確認メールを送ったか */
let done = $ref(false);

definePageMetadata({
	title: i18n.ts.signup,
	icon: "ph-user-plus ph-bold ph-lg",
});
</script>
