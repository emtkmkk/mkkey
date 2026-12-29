<template>
	<div class="lzyxtsnt">
		<ImgWithBlurhash
			v-if="file?.type.startsWith('image/')"
			:hash="file.blurhash"
			:src="file.url"
			:alt="file.comment"
			:title="file.comment"
			:cover="false"
		/>
		<XMediaList v-else-if="file" :media-list="[file]" stacked />
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ページのメディアブロック（画像・動画・音声）の表示。
 *
 * @remarks
 * 動画と音声は、投稿やギャラリーと同じ部品（MkMediaList）で表示する。
 *
 * @internal
 */
import { PropType } from "vue";
import ImgWithBlurhash from "@/components/MkImgWithBlurhash.vue";
import XMediaList from "@/components/MkMediaList.vue";
import { ImageBlock } from "@/scripts/hpml/block";
import { Hpml } from "@/scripts/hpml/evaluator";

const props = defineProps<{
	block: PropType<ImageBlock>;
	hpml: PropType<Hpml>;
}>();

const file = props.hpml.page.attachedFiles.find(
	(x) => x.id === props.block.fileId
);
</script>

<style lang="scss" scoped>
.lzyxtsnt {
	> img {
		max-width: 100%;
	}
}
</style>
