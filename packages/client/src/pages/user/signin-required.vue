<template>
	<div class="_fullinfo">
		<i class="ph-lock ph-bold" :class="$style.icon" aria-hidden="true"></i>
		<div :class="$style.text">{{ i18n.ts.contentsRequireSignin }}</div>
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
.icon {
	display: block;
	margin-bottom: var(--margin);
	font-size: 6rem;
	line-height: 1;
	opacity: 0.7;
}

// 言語ファイルの改行をそのまま出す。狭い画面でも途中で折り返しにくいよう、_fullinfo の左右の余白（2rem）を詰める
.text {
	margin: 0 -1.75rem;
	white-space: pre-line;
}

.login {
	margin: var(--margin) auto 0;
}
</style>
