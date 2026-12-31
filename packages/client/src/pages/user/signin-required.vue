<template>
	<div class="_fullinfo">
		<div>{{ i18n.ts.contentsRequireSignin }}</div>
		<MkButton primary rounded inline :class="$style.login" @click="login">{{
			i18n.ts.login
		}}</MkButton>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ユーザーが「未ログインの人にコンテンツの一覧を見せない」設定にしているとき、一覧の代わりに出す案内。
 *
 * @see {@link isContentsHiddenFromGuest}
 * @internal
 */
import MkButton from "@/components/MkButton.vue";
import { i18n } from "@/i18n";
import { pleaseLogin } from "@/scripts/please-login";

/** ログイン画面を出す。閉じたら今のページに戻る */
function login(): void {
	pleaseLogin(window.location.href);
}
</script>

<style lang="scss" module>
.login {
	margin: var(--margin) auto 0;
}
</style>
