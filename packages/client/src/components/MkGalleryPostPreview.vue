<template>
	<MkA :to="`/gallery/${post.id}`" class="ttasepnz _panel">
		<div class="thumbnail">
			<ImgWithBlurhash
				v-if="cover"
				class="img"
				:class="{ hidden }"
				:src="hidden ? null : cover.thumbnailUrl"
				:hash="cover.blurhash"
				:alt="hidden ? '' : cover.comment ?? ''"
				:force-blurhash="hidden"
			/>
			<div v-else class="empty">
				<i class="ph-image-square ph-bold ph-lg"></i>
			</div>
			<div v-if="cover && hidden" class="sensitive">
				<i class="ph-eye-slash ph-bold ph-lg"></i>
				<span v-if="isSensitive">{{ i18n.ts.sensitive }}</span>
			</div>
			<div v-if="post.files && post.files.length > 1" class="count">
				<i class="ph-images ph-bold"></i>
				{{ post.files.length }}
			</div>
		</div>
		<div class="body">
			<div class="title" :title="post.title">{{ post.title }}</div>
			<div class="info">
				<MkAvatar :user="post.user" class="avatar" disable-link />
				<MkUserName :user="post.user" class="name" />
				<span v-if="post.likedCount > 0" class="likes">
					<i class="ph-heart ph-bold"></i>
					{{ post.likedCount }}
				</span>
			</div>
		</div>
	</MkA>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ギャラリー投稿のプレビューカード。
 *
 * @remarks
 * - 先頭の画像・タイトル・投稿者・いいね数を表示する
 * - センシティブな投稿の画像は、設定に従ってぼかす
 *
 * @public
 */
import * as misskey from "calckey-js";
import ImgWithBlurhash from "@/components/MkImgWithBlurhash.vue";
import { defaultStore } from "@/store";
import { i18n } from "@/i18n";

const props = defineProps<{
	post: misskey.entities.GalleryPost;
}>();

/** 一覧に出す画像。ドライブから削除されて 1 つも無い場合は null */
const cover = $computed(() => props.post.files?.[0] ?? null);

/** 投稿全体か、一覧に出す画像のどちらかがセンシティブ指定されているか */
const isSensitive = $computed(
	() => props.post.isSensitive || cover?.isSensitive === true
);

const hidden = $computed(
	() =>
		defaultStore.state.nsfw === "force" ||
		(isSensitive && defaultStore.state.nsfw !== "ignore")
);
</script>

<style lang="scss" scoped>
.ttasepnz {
	display: flex;
	flex-direction: column;
	min-width: 0;
	overflow: hidden;

	&:hover {
		text-decoration: none;

		> .thumbnail > .img {
			transform: scale(1.05);
		}

		> .body > .title {
			color: var(--accent);
		}
	}

	&:focus-visible {
		outline: solid 0.125rem var(--accent);
	}

	> .thumbnail {
		position: relative;
		aspect-ratio: 1;
		overflow: hidden;
		background: var(--bg);

		> .img {
			position: absolute;
			inset: 0;
			transition: transform 0.3s ease;

			&.hidden {
				filter: brightness(0.5);
			}
		}

		> .empty {
			display: flex;
			align-items: center;
			justify-content: center;
			height: 100%;
			color: var(--fgTransparentWeak);
			font-size: 2rem;
		}

		> .sensitive {
			position: absolute;
			inset: 0;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 0.25rem;
			color: #fff;
			font-size: 0.8em;
		}

		> .count {
			position: absolute;
			top: 0.5rem;
			right: 0.5rem;
			padding: 0.125rem 0.5rem;
			border-radius: 62.4375rem;
			background: rgba(0, 0, 0, 0.6);
			color: #fff;
			font-size: 0.75em;
		}
	}

	> .body {
		padding: 0.625rem 0.75rem 0.75rem 0.75rem;

		> .title {
			overflow: hidden;
			font-weight: bold;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		> .info {
			display: flex;
			align-items: center;
			gap: 0.375rem;
			margin-top: 0.375rem;
			font-size: 0.8em;

			> .avatar {
				flex-shrink: 0;
				width: 1.25rem;
				height: 1.25rem;
			}

			> .name {
				flex: 1;
				min-width: 0;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}

			> .likes {
				flex-shrink: 0;
				opacity: 0.75;
			}
		}
	}
}
</style>
