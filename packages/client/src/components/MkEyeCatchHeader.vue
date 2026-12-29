<template>
	<header class="mkeyecatch">
		<img v-if="image" class="cover" :src="image" :alt="alt ?? ''" />
		<div class="shade"></div>
		<div class="body">
			<slot></slot>
		</div>
	</header>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * アイキャッチ画像を背景にした見出し。ページとカテゴリの詳細画面で共通に使う。
 *
 * @remarks
 * - スロットにタイトルや操作ボタンを入れる
 * - どんな画像の上でも文字とボタンが読めるよう、画像に暗い幕を重ねる
 * - 画像が無いときは、代わりにグラデーションを敷く
 * - 本文までの距離が長くならないよう、画像は低く切り抜く。大きく見せたい画像は本文に置いてもらう
 * - NB: 文字量に応じて縦に伸びる。高さを固定すると、長いタイトルでボタンがはみ出す
 *
 * @internal
 */
defineProps<{
	/** 背景にする画像の URL */
	image?: string | null;
	/** 画像の説明（ALT） */
	alt?: string | null;
}>();
</script>

<style lang="scss" scoped>
.mkeyecatch {
	// 画像の上では、テーマの明暗によらず白い文字と濃いボタンにする
	--buttonBg: rgba(0, 0, 0, 0.55);
	--buttonHoverBg: rgba(0, 0, 0, 0.75);
	position: relative;
	display: flex;
	align-items: flex-end;
	min-height: 9.375rem;
	color: #fff;
	// 画像が無いときの背景
	background: linear-gradient(to bottom right, #31748f, #9ccfd8);

	> .cover,
	> .shade {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	> .cover {
		object-fit: cover;
	}

	> .shade {
		// 全体を少し暗くし、文字とボタンが載る下側をさらに暗くする
		background: linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.6));
	}

	> .body {
		position: relative;
		flex: 1;
		box-sizing: border-box;
		min-width: 0;
		padding: 1rem;
		text-shadow: 0 0 0.375rem rgba(0, 0, 0, 0.6);
	}
}
</style>
