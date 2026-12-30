<template>
	<MkStickyContainer>
		<template #header
			><MkPageHeader
				:actions="headerActions"
				:tabs="headerTabs"
				:display-back-button="true"
		/></template>
		<MkSpacer :content-max="800">
			<transition
				:name="$store.state.animation ? 'fade' : ''"
				mode="out-in"
			>
				<div
					v-if="page"
					:key="page.id"
					v-size="{ max: [450] }"
					class="xcukqgmh"
				>
					<div class="_block main">
						<MkEyeCatchHeader
							class="header"
							:image="page.eyeCatchingImage?.url"
							:alt="page.eyeCatchingImage?.comment"
						>
							<h1>{{ page.title || page.name }}</h1>
							<div class="meta">
								<div class="info">
									<MkA
										class="author"
										:to="`/@${page.user.username}`"
									>
										<MkAvatar
											:user="page.user"
											class="avatar"
											disable-link
										/>
										<MkUserName :user="page.user" />
									</MkA>
									<span v-if="!page.isPublic">
										<i class="ph-lock ph-bold"></i>
										{{ i18n.ts._pages.notPublic }}
									</span>
								</div>
								<div class="menu">
									<MkButton
										v-if="isMine"
										inline
										link
										:to="`/pages/edit/${page.id}`"
										><i class="ph-pencil ph-bold ph-lg"></i>
										{{ i18n.ts.edit }}</MkButton
									>
									<MkFollowButton
										v-if="!isMine"
										:user="page.user"
										:inline="true"
										:transparent="false"
										:full="true"
										is-following-hidden
									/>
									<MkButton
										v-tooltip="i18n.ts.menu"
										inline
										class="more"
										:aria-label="i18n.ts.menu"
										@click="openMenu"
										><i
											class="ph-dots-three ph-bold ph-lg"
										></i
									></MkButton>
								</div>
							</div>
						</MkEyeCatchHeader>
						<div class="content">
							<XPage :page="page" />
						</div>
						<div class="dates">
							<span
								>{{ i18n.ts.createdAt }}:
								<MkTime :time="page.createdAt" mode="detail"
							/></span>
							<span v-if="page.createdAt != page.updatedAt"
								>{{ i18n.ts.updatedAt }}:
								<MkTime :time="page.updatedAt" mode="detail"
							/></span>
						</div>
						<div class="actions">
							<div class="like">
								<MkButton
									v-if="page.isLiked"
									v-tooltip="i18n.ts._pages.unlike"
									class="button"
									primary
									@click="unlike()"
									><i class="ph-heart ph-fill ph-lg"></i
									><span
										v-if="page.likedCount > 0"
										class="count"
										>{{ page.likedCount }}</span
									></MkButton
								>
								<MkButton
									v-else
									v-tooltip="i18n.ts._pages.like"
									class="button"
									@click="like()"
									><i class="ph-heart ph-bold ph-lg"></i
									><span
										v-if="page.likedCount > 0"
										class="count"
										>{{ page.likedCount }}</span
									></MkButton
								>
							</div>
							<div class="other">
								<button
									v-tooltip="i18n.ts.shareWithNote"
									v-click-anime
									class="_button"
									@click="shareWithNote"
								>
									<i
										class="ph-repeat ph-bold ph-lg ph-fw"
									></i>
								</button>
								<button
									v-if="shareAvailable()"
									v-tooltip="i18n.ts.share"
									v-click-anime
									class="_button"
									@click="share"
								>
									<i
										class="ph-share-network ph-bold ph-lg ph-fw"
									></i>
								</button>
							</div>
						</div>
					</div>
					<MkAd :prefer="['inline', 'inline-big']" />
					<MkContainer
						:max-height="300"
						:foldable="true"
						:expanded="false"
						class="other"
					>
						<template #header
							><i class="ph-clock ph-bold ph-lg"></i>
							{{ i18n.ts.recentPosts }}</template
						>
						<MkPagination
							v-slot="{ items }"
							:pagination="otherPostsPagination"
						>
							<MkPagePreview
								v-for="page in items"
								:key="page.id"
								:page="page"
								class="_gap"
							/>
						</MkPagination>
					</MkContainer>
				</div>
				<MkError v-else-if="error" @retry="fetchPage()" />
				<MkLoading v-else />
			</transition>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ユーザーが作成したページの詳細表示。
 *
 * @remarks
 * - いいね・共有・ピン留めなどの操作を提供する
 * - 見出しの操作が「…」だけのときは、作者名の右に置いて見出しを低く保つ
 *
 * @public
 */
import { computed, watch } from "vue";
import XPage from "@/components/page/page.vue";
import MkEyeCatchHeader from "@/components/MkEyeCatchHeader.vue";
import MkButton from "@/components/MkButton.vue";
import * as os from "@/os";
import { $i } from "@/account";
import { pleaseLogin } from "@/scripts/please-login";
import { url } from "@/config";
import MkFollowButton from "@/components/MkFollowButton.vue";
import MkContainer from "@/components/MkContainer.vue";
import MkPagination from "@/components/MkPagination.vue";
import MkPagePreview from "@/components/MkPagePreview.vue";
import { i18n } from "@/i18n";
import copyToClipboard from "@/scripts/copy-to-clipboard";
import { definePageMetadata } from "@/scripts/page-metadata";
import { shareAvailable } from "@/scripts/share-available";

const props = defineProps<{
	pageName: string;
	username: string;
}>();

let page = $ref(null);
let error = $ref(null);
const otherPostsPagination = {
	endpoint: "users/pages" as const,
	limit: 6,
	params: computed(() => ({
		userId: page.user.id,
	})),
};
const isMine = $computed(() => $i != null && $i.id === page?.userId);
const path = $computed(() => `${props.username}/${props.pageName}`);

/**
 * 作者をフォローしているかなどの情報を取る
 *
 * @remarks
 * ページの応答には含まれない。表示してから取ると、見出しのボタンが後から出たり動いたりするため、
 * ページと同時に取っておく。
 *
 * @returns 未ログインや自分のページで不要なとき、取れなかったときは null（フォローボタンが自分で取り直す）
 */
function fetchAuthor() {
	if ($i == null || $i.username === props.username) return null;
	return os.api("users/show", { username: props.username }).catch(() => null);
}

function fetchPage() {
	page = null;
	error = null;
	Promise.all([
		os.api("pages/show", {
			name: props.pageName,
			username: props.username,
		}),
		fetchAuthor(),
	])
		.then(([_page, author]) => {
			if (author != null && author.id === _page.userId) {
				_page.user = { ..._page.user, ...author };
			}
			page = _page;
		})
		.catch((err) => {
			error = err;
		});
}

function copyUrl() {
	copyToClipboard(`${url}/@${page.user.username}/pages/${page.name}`);
	os.success();
}

/** リンクのコピーやピン留めなど、よく使う操作以外をまとめたメニューを開く */
function openMenu(ev: MouseEvent) {
	const pinned = $i?.pinnedPageId === page.id;
	os.popupMenu(
		[
			{
				text: i18n.ts.copyUrl,
				icon: "ph-link-simple ph-bold ph-lg",
				action: copyUrl,
			},
			{
				type: "link",
				text: i18n.ts._pages.viewSource,
				icon: "ph-code ph-bold ph-lg",
				to: `/@${props.username}/pages/${props.pageName}/view-source`,
			},
			isMine
				? {
						text: pinned ? i18n.ts.unpin : i18n.ts.pin,
						icon: `${
							pinned ? "ph-push-pin-slash" : "ph-push-pin"
						} ph-bold ph-lg`,
						action: () => pin(!pinned),
				  }
				: undefined,
		],
		(ev.currentTarget ?? ev.target) as HTMLElement
	);
}

function share() {
	navigator.share({
		title: page.title ?? page.name,
		text: page.summary,
		url: `${url}/@${page.user.username}/pages/${page.name}`,
	});
}

function shareWithNote() {
	os.post({
		initialText: `${page.title || page.name} ${url}/@${
			page.user.username
		}/pages/${page.name}`,
		instant: true,
	});
}

function like() {
	pleaseLogin(`/@${props.username}/pages/${props.pageName}`);
	if ($i == null) return;
	os.apiWithDialog("pages/like", {
		pageId: page.id,
	}).then(() => {
		page.isLiked = true;
		page.likedCount++;
	});
}

async function unlike() {
	os.apiWithDialog("pages/unlike", {
		pageId: page.id,
	}).then(() => {
		page.isLiked = false;
		page.likedCount--;
	});
}

function pin(pin) {
	os.apiWithDialog("i/update", {
		pinnedPageId: pin ? page.id : null,
	});
}

watch(() => path, fetchPage, { immediate: true });

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata(
	computed(() =>
		page
			? {
					title: page.title || page.name,
					avatar: page.user,
					path: `/@${page.user.username}/pages/${page.name}`,
					share: {
						title: page.title || page.name,
						text: page.summary,
					},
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

.xcukqgmh {
	> .main {
		// 先頭と末尾の要素の余白が、カードの外へはみ出さないようにする
		display: flow-root;
		> * {
			margin: 1rem;
		}

		> .header {
			margin: 0;

			h1 {
				margin: 0 0 0.75rem 0;
				font-size: 1.6em;
				overflow-wrap: anywhere;
			}

			.meta {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 1rem 0.75rem;
			}

			.info {
				display: flex;
				flex-wrap: wrap;
				min-width: 0;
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
			}

			.menu {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.5rem;
				// 作者名の下の段に置く
				flex: 0 0 100%;

				// 「…」だけなら作者名の右に置く。入りきらないときは自然に下の段へ回る
				// NOTE: :has() に対応していない古いブラウザでは、常に下の段になる
				&:has(> .more:only-child) {
					flex: none;
				}

				> .more {
					min-width: 0;
				}

				// アイコンと文字を中央でそろえる
				::v-deep(.content) {
					display: flex;
					align-items: center;
					justify-content: center;
					gap: 0.35em;
				}
			}
		}

		// 左右の余白は見出しの文字とそろえる
		> .content,
		> .dates {
			margin: 1.5rem 1rem;
		}

		> .dates {
			display: flex;
			flex-wrap: wrap;
			justify-content: flex-end;
			gap: 0.25rem 1rem;
			font-size: 0.85em;
			opacity: 0.75;
		}

		> .actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
			margin: 1.5rem 1rem;
			padding: 1rem 0 0 0;
			border-top: solid 0.03125rem var(--divider);

			> .like {
				> .button {
					--accent: #eb6f92;
					--X8: #eb6f92;
					--buttonBg: rgb(216 71 106 / 5%);
					--buttonHoverBg: rgb(216 71 106 / 10%);
					color: #eb6f92;

					// 隣の共有ボタンとアイコンの高さをそろえる
					::v-deep(.content) {
						display: flex;
						align-items: center;
						justify-content: center;
					}

					::v-deep(.count) {
						margin-left: 0.5em;
					}
				}
			}

			> .other {
				display: flex;
				align-items: center;

				> button {
					// 文字の基準線ではなく中央でそろえ、アイコンの上下のずれを防ぐ
					display: inline-flex;
					align-items: center;
					padding: 0.125rem;
					margin: 0 0.5rem;

					&:hover {
						color: var(--fgHighlighted);
					}
				}
			}
		}
	}

	> .other {
		margin-top: var(--margin);
	}

	&.max-width_450px > .main {
		> .content,
		> .dates,
		> .actions {
			margin: 1rem;
		}
	}
}
</style>
