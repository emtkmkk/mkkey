<template>
	<div class="grid">
		<MkGalleryPostPreview
			v-for="post in posts"
			:key="post.id"
			:post="post"
		/>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ギャラリー投稿のカードを格子状に並べる。
 *
 * @remarks
 * 一覧・投稿の詳細・ユーザーページで同じ見た目にするための共通部品。
 *
 * @public
 */
import * as misskey from "calckey-js";
import MkGalleryPostPreview from "@/components/MkGalleryPostPreview.vue";

defineProps<{
	posts: misskey.entities.GalleryPost[];
}>();
</script>

<style lang="scss" scoped>
.grid {
	display: grid;
	// スマホの幅でも 2 列で並ぶ大きさにする
	grid-template-columns: repeat(auto-fill, minmax(min(9.5rem, 100%), 1fr));
	gap: 0.75rem;

	@media (min-width: 43.75rem) {
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
	}
}
</style>
