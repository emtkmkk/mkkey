<template>
	<XModalWindow
		ref="dialog"
		:width="400"
		@close="dialog!.close()"
		@closed="$emit('closed')"
	>
		<template #header>{{ title }}</template>

		<div class="_monolithic_">
			<div class="_section">
				<XSignup
					:auto-set="autoSet"
					:invitation-code="invitationCode"
					@signup="onSignup"
					@signup-email-pending="onSignupEmailPending"
				/>
			</div>
		</div>
	</XModalWindow>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 新規登録・登録申請のダイアログ。中身は MkSignup。
 *
 * @remarks
 * 承認制で招待コードがないときは、見出しを「登録申請」にする（トップページのボタンと合わせる）。
 *
 * @internal
 */
import XSignup from "@/components/MkSignup.vue";
import XModalWindow from "@/components/MkModalWindow.vue";
import { i18n } from "@/i18n";
import { instance } from "@/instance";

const props = withDefaults(
	defineProps<{
		autoSet?: boolean;
		/** 招待 URL から開いたときの招待コード */
		invitationCode?: string | null;
	}>(),
	{
		autoSet: false,
		invitationCode: null,
	}
);

const emit = defineEmits<{
	(ev: "done"): void;
	(ev: "closed"): void;
}>();

const dialog = $ref<InstanceType<typeof XModalWindow>>();

/** 見出し。承認制で招待コードがなければ「登録申請」 */
const title =
	(instance as { registrationMode?: string }).registrationMode === "approval" &&
	!props.invitationCode
		? "登録申請"
		: i18n.ts.signup;

function onSignup(res) {
	emit("done", res);
	dialog?.close();
}

function onSignupEmailPending() {
	dialog?.close();
}
</script>
