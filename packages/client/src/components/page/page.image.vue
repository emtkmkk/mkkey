<template>
	<div v-if="file" class="lzyxtsnt" :class="[size, { image: isImage }]">
		<XMediaList
			class="media"
			:media-list="[file]"
			:raw="size !== 'small'"
			stacked
		/>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ページのメディアブロック（画像・動画・音声）の表示。
 *
 * @remarks
 * - 投稿やギャラリーと同じ部品（MkMediaList）で表示する。画像を押したときの拡大や、
 *   閲覧注意・データセーバーで隠す動きも、この部品に任せている。
 * - 画像は大きさを選べる。「小」は続けて置くと 3 枚まで横に並ぶ。
 * - NOTE: 「小」だけは、通信量を減らすために縮小版の画像を使う（拡大すると本画像になる）。
 *
 * @internal
 */
import { PropType } from "vue";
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

const isImage = file?.type.startsWith("image/") ?? false;

/** 表示する大きさ。動画と音声は操作ボタンが収まらなくなるため、常に横幅いっぱいにする */
const size = isImage ? props.block.size ?? "full" : "full";
</script>

<style lang="scss" scoped>
.lzyxtsnt {
	// 縦に長い画像も、縮めずに横幅に合わせて見せる
	--mediaMaxHeight: none;

	// 縦に続けて置いた画像を 1 枚の絵のようにつなげられるよう、角を丸めない
	&.image.full {
		--radius: 0;
	}

	&.medium {
		margin-bottom: 0.5rem;
	}

	&.medium > .media {
		// NOTE: ページの「中央寄せ」に従うよう、文字と同じ扱いにする
		display: inline-block;
		width: 60%;
		vertical-align: top;
	}

	&.small {
		--mediaMaxHeight: 16rem;
		display: inline-block;
		width: calc((100% - 1.5rem) / 3);
		margin: 0 0.5rem 0.5rem 0;
		vertical-align: top;

		// 隠しているときの説明が、スマホの細い枠からはみ出さないようにする
		::v-deep(.qjewsnkg .wrapper) {
			font-size: min(0.8em, 2.4vw);
		}
	}

	// 文章の途中に置く画像なので、投稿の画像に重ねているボタンや印、背景は出さない
	::v-deep(.gqnyydlz) {
		background: none;

		> .hide,
		.gif {
			display: none;
		}
	}
}
</style>
