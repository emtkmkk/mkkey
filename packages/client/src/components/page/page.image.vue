<template>
	<div class="lzyxtsnt">
		<XImage
			v-if="isImage && hidden"
			class="hidden"
			:style="{ aspectRatio }"
			:image="file"
			@show="hidden = false"
		/>
		<ImgWithBlurhash
			v-else-if="isImage"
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
 * - 動画と音声は、投稿やギャラリーと同じ部品（MkMediaList）で表示する。
 * - センシティブな画像などは、見る人の設定に従って押すまで隠す（{@link shouldHideMedia}）。
 *   隠している間だけ投稿の画像の部品を使い、表示した後は切り抜かずに本画像を出す。
 *
 * @internal
 */
import { PropType } from "vue";
import ImgWithBlurhash from "@/components/MkImgWithBlurhash.vue";
import XImage from "@/components/MkMediaImage.vue";
import XMediaList from "@/components/MkMediaList.vue";
import { ImageBlock } from "@/scripts/hpml/block";
import { Hpml } from "@/scripts/hpml/evaluator";
import { shouldHideMedia } from "@/scripts/should-hide-media";

const props = defineProps<{
	block: PropType<ImageBlock>;
	hpml: PropType<Hpml>;
}>();

const file = props.hpml.page.attachedFiles.find(
	(x) => x.id === props.block.fileId
);
const isImage = file?.type.startsWith("image/") ?? false;

let hidden = $ref(file != null && shouldHideMedia(file));

/** 隠している間の枠の縦横比。表示したときに本文がずれないよう、画像に合わせる */
const aspectRatio = (() => {
	const { width, height, orientation } = file?.properties ?? {};
	if (!width || !height) return "16 / 9";
	// NOTE: 5 以上は、縦横を入れ替えて表示する向きの写真
	return orientation >= 5 ? `${height} / ${width}` : `${width} / ${height}`;
})();
</script>

<style lang="scss" scoped>
.lzyxtsnt {
	> img {
		max-width: 100%;
	}

	> .hidden {
		display: block;
		width: 100%;
		overflow: hidden;
		cursor: pointer;
	}
}
</style>
