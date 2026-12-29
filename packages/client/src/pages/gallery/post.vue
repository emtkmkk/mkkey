<template>
	<MkStickyContainer>
		<template #header
			><MkPageHeader :actions="headerActions" :tabs="headerTabs"
		/></template>
		<MkSpacer :content-max="1000" :margin-min="16" :margin-max="32">
			<div class="_root">
				<transition
					:name="$store.state.animation ? 'fade' : ''"
					mode="out-in"
				>
					<div v-if="post" class="rkxwuolj">
						<div class="files" @click.stop>
							<XMediaList
								v-if="files.length > 0"
								:media-list="files"
								stacked
								raw
							/>
							<div v-else class="noFiles _panel">
								<i class="ph-file-x ph-bold ph-lg"></i>
								{{ i18n.ts.deletedDriveFile }}
							</div>
						</div>
						<div class="body _block">
							<h1 class="title">{{ post.title }}</h1>
							<div class="info">
								<MkA class="author" :to="userPage(post.user)">
									<MkAvatar
										:user="post.user"
										class="avatar"
										disable-link
									/>
									<MkUserName :user="post.user" />
								</MkA>
								<span class="date"
									><MkTime
										:time="post.createdAt"
										mode="detail"
								/></span>
							</div>
							<div v-if="post.description" class="description">
								<Mfm
									:text="preprocessForView(post.description)"
								/>
							</div>
							<div class="actions">
								<MkButton
									v-tooltip="
										post.isLiked
											? i18n.ts._gallery.unlike
											: i18n.ts._gallery.like
									"
									class="like"
									inline
									:primary="post.isLiked"
									:disabled="liking"
									:aria-pressed="post.isLiked"
									@click="toggleLike()"
									><i
										class="ph-heart ph-lg"
										:class="
											post.isLiked ? 'ph-fill' : 'ph-bold'
										"
									></i
									><span
										v-if="post.likedCount > 0"
										class="count"
										>{{ post.likedCount }}</span
									></MkButton
								>
								<MkButton inline @click="shareWithNote"
									><i class="ph-repeat ph-bold ph-lg"></i>
									{{ i18n.ts.shareWithNote }}</MkButton
								>
								<MkButton
									v-tooltip="i18n.ts.menu"
									class="more"
									inline
									:aria-label="i18n.ts.menu"
									@click="openMenu"
									><i class="ph-dots-three ph-bold ph-lg"></i
								></MkButton>
								<MkButton
									v-if="isMine"
									class="end"
									inline
									link
									:to="`/gallery/${post.id}/edit`"
									><i class="ph-pencil ph-bold ph-lg"></i>
									{{ i18n.ts.edit }}</MkButton
								>
								<MkFollowButton
									v-else
									class="end"
									:user="post.user"
									:inline="true"
									:transparent="false"
									:full="true"
									is-following-hidden
								/>
							</div>
						</div>
						<MkAd :prefer="['inline', 'inline-big']" />
						<section v-if="otherPosts.length > 0" class="others">
							<h2>
								<span>{{ i18n.ts._gallery.otherPosts }}</span>
								<MkA
									class="_link"
									:to="userPage(post.user, 'gallery')"
									>{{ i18n.ts._gallery.seeAll }}</MkA
								>
							</h2>
							<MkGalleryPostGrid :posts="otherPosts" />
						</section>
					</div>
					<MkError v-else-if="error" @retry="fetchPost()" />
					<MkLoading v-else />
				</transition>
			</div>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ギャラリー投稿の詳細表示ページ。
 *
 * @remarks
 * - 投稿のメディア・説明・いいね・共有を表示する
 * - 所有者のみ編集と削除ができる
 * - センシティブな投稿は、すべての画像をセンシティブとして扱う
 * - 添付メディアの拡大は {@link MkMediaList}（PhotoSwipe）に任せる
 *
 * @public
 */
import { computed, watch } from "vue";
import * as misskey from "calckey-js";
import MkButton from "@/components/MkButton.vue";
import * as os from "@/os";
import MkGalleryPostGrid from "@/components/MkGalleryPostGrid.vue";
import MkFollowButton from "@/components/MkFollowButton.vue";
import XMediaList from "@/components/MkMediaList.vue";
import { url } from "@/config";
import { i18n } from "@/i18n";
import { userPage } from "@/filters/user";
import { definePageMetadata } from "@/scripts/page-metadata";
import { shareAvailable } from "@/scripts/share-available";
import { pleaseLogin } from "@/scripts/please-login";
import { preprocessForView } from "@/scripts/preprocess";
import copyToClipboard from "@/scripts/copy-to-clipboard";
import { useRouter } from "@/router";
import { $i } from "@/account";

type GalleryPost = misskey.entities.GalleryPost;

/** 「この人の他の投稿」に出す件数 */
const OTHER_POSTS_LIMIT = 6;

const router = useRouter();

const props = defineProps<{
	postId: string;
}>();

let post = $ref<GalleryPost | null>(null);
let error = $ref<unknown>(null);
let otherPosts = $ref<GalleryPost[]>([]);
let liking = $ref(false);

const isMine = $computed(() => $i != null && $i.id === post?.user.id);

const files = $computed(() =>
	(post?.files ?? []).map((file) => ({
		...file,
		isSensitive: file.isSensitive || post!.isSensitive,
	}))
);

async function fetchPost() {
	const postId = props.postId;
	post = null;
	error = null;
	otherPosts = [];
	try {
		const fetched = await os.api("gallery/posts/show", { postId });
		// 取得中に別の投稿へ移動していたら、そちらを優先する
		if (props.postId !== postId) return;
		post = fetched;
	} catch (err) {
		if (props.postId === postId) error = err;
		return;
	}

	const posts = await os.api("users/gallery/posts", {
		userId: post!.user.id,
		// 表示中の投稿が含まれる分だけ、1 件多く取得する
		limit: OTHER_POSTS_LIMIT + 1,
	});
	if (props.postId !== postId) return;
	otherPosts = posts
		.filter((other) => other.id !== postId)
		.slice(0, OTHER_POSTS_LIMIT);
}

function share() {
	navigator.share({
		title: post!.title,
		text: post!.description ?? undefined,
		url: `${url}/gallery/${post!.id}`,
	});
}

function shareWithNote() {
	os.post({
		initialText: `${post!.title} ${url}/gallery/${post!.id}`,
	});
}

async function toggleLike() {
	pleaseLogin(`/gallery/${props.postId}`);
	if ($i == null || post == null) return;

	const target = post;
	const liked = target.isLiked === true;
	liking = true;
	try {
		await os.apiWithDialog(
			liked ? "gallery/posts/unlike" : "gallery/posts/like",
			{ postId: target.id }
		);
		target.isLiked = !liked;
		target.likedCount += liked ? -1 : 1;
	} finally {
		liking = false;
	}
}

async function del() {
	const { canceled } = await os.confirm({
		type: "warning",
		text: i18n.t("removeAreYouSure", { x: post!.title }),
	});
	if (canceled) return;
	await os.apiWithDialog("gallery/posts/delete", { postId: post!.id });
	router.push("/gallery");
}

/** 共有や削除など、よく使う操作以外をまとめたメニューを開く */
function openMenu(ev: MouseEvent) {
	os.popupMenu(
		[
			{
				text: i18n.ts.copyLink,
				icon: "ph-link-simple ph-bold ph-lg",
				action: () => {
					copyToClipboard(`${url}/gallery/${post!.id}`);
					os.success();
				},
			},
			shareAvailable()
				? {
						text: i18n.ts.share,
						icon: "ph-share-network ph-bold ph-lg",
						action: share,
				  }
				: undefined,
			...(isMine
				? [
						null,
						{
							text: i18n.ts.delete,
							icon: "ph-trash ph-bold ph-lg",
							danger: true,
							action: del,
						},
				  ]
				: []),
		],
		(ev.currentTarget ?? ev.target) as HTMLElement
	);
}

watch(() => props.postId, fetchPost, { immediate: true });

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata(
	computed(() =>
		post
			? {
					title: post.title,
					avatar: post.user,
			  }
			: null
	)
);
</script>

<style lang="scss" scoped>
.fade-enter-active,
.fade-leave-active {
	transition: opacity 0.125s ease;
}
.fade-enter-from,
.fade-leave-to {
	opacity: 0;
}

.rkxwuolj {
	> .files {
		margin-bottom: var(--margin);

		> .noFiles {
			padding: 3rem 1rem;
			text-align: center;
			opacity: 0.8;
		}
	}

	> .body {
		padding: 1.5rem;

		> .title {
			margin: 0 0 0.75rem 0;
			font-size: 1.4em;
			overflow-wrap: anywhere;
		}

		> .info {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25rem 1rem;
			font-size: 0.85em;

			> .author {
				display: flex;
				align-items: center;
				gap: 0.5rem;
				min-width: 0;

				> .avatar {
					width: 1.75rem;
					height: 1.75rem;
				}
			}

			> .date {
				opacity: 0.75;
			}
		}

		> .description {
			margin-top: 1rem;
			overflow-wrap: anywhere;
		}

		> .actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
			margin-top: 1.25rem;
			padding-top: 1rem;
			border-top: solid 0.03125rem var(--divider);

			> .like {
				--accent: #eb6f92;
				--X8: #eb6f92;
				--buttonBg: rgb(216 71 106 / 5%);
				--buttonHoverBg: rgb(216 71 106 / 10%);
				min-width: 0;

				&:not(.primary) {
					color: #eb6f92;
				}

				.count {
					margin-left: 0.5em;
				}
			}

			> .more {
				min-width: 0;
			}

			> .end {
				margin-left: auto;
			}
		}
	}

	> .others {
		margin-top: 2rem;

		> h2 {
			display: flex;
			justify-content: space-between;
			margin: 0 0 0.75rem 0;
			font-size: 1em;

			> ._link {
				font-weight: normal;
			}
		}
	}
}
</style>
