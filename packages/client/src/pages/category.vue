<template>
	<MkStickyContainer>
		<template #header>
			<MkPageHeader :actions="headerActions" :tabs="headerTabs" :display-back-button="true" />
		</template>
		<MkSpacer :content-max="800">
			<transition :name="$store.state.animation ? 'fade' : ''" mode="out-in">
				<div v-if="category" :key="category.id" v-size="{ max: [450] }" class="xcukqgmh">
					<div class="_block main">
						<MkEyeCatchHeader
							class="header"
							:image="category.eyeCatchingImage?.url"
							:alt="category.eyeCatchingImage?.comment"
						>
							<h1>{{ category.title || category.name }}</h1>
							<div class="menu-actions">
								<button
									v-tooltip="i18n.ts.copyUrl"
									@click="copyUrl"
									class="menu _button"
								>
									<i class="ph-link-simple ph-bold ph-lg" />
								</button>
								<button
									v-tooltip="i18n.ts.download"
									@click="downloadCategory($event)"
									class="menu _button"
								>
									<i class="ph-download-simple ph-bold ph-lg" />
								</button>
								<template
									v-if="$i && $i.id === category.userId"
								>
									<MkA
										v-tooltip="i18n.ts._categories.editCategory"
										class="menu _button"
										:to="`/categories/edit/${category.id}`"
										><i class="ph-pencil ph-bold ph-lg"
									/></MkA>
								</template>
								<MkCategoryFollowButton
									:categoryId="category.id"
									:initialValue="followCategories.includes(category.id)"
								/>
							</div>
						</MkEyeCatchHeader>
						<div class="content">
							<div>{{ category.summary }}</div>
							<XCategory :category="category" />
						</div>
						<div class="dates">
							<span
								>{{ i18n.ts.createdAt }}:
								<MkTime :time="category.createdAt" mode="detail"
							/></span>
							<span v-if="category.createdAt != category.updatedAt"
								>{{ i18n.ts.updatedAt }}:
								<MkTime :time="category.updatedAt" mode="detail"
							/></span>
						</div>
						<div class="actions">
							<div class="other">
								<button
									v-tooltip="i18n.ts.shareWithNote"
									v-click-anime
									class="_button"
									@click="shareWithNote"
								>
									<i class="ph-repeat ph-bold ph-lg ph-fw"></i>
								</button>
								<button
									v-if="shareAvailable()"
									v-tooltip="i18n.ts.share"
									v-click-anime
									class="_button"
									@click="share"
								>
									<i class="ph-share-network ph-bold ph-lg ph-fw"></i>
								</button>
							</div>
							<div class="user">
								<MkAvatar :user="category.user" class="avatar" />
								<div class="name">
									<MkUserName :user="category.user" style="display: block" />
									<MkAcct :user="category.user" />
								</div>
								<MkFollowButton
									v-if="!$i || $i.id != category.user.id"
									:user="category.user"
									:inline="true"
									:transparent="false"
									:full="true"
									class="koudoku"
									is-following-hidden
								/>
							</div>
						</div>
					</div>
					<MkAd :prefer="['inline', 'inline-big']" />
					<MkContainer :max-height="300" :foldable="true" :expanded="false" class="other">
						<template #header>
							<i class="ph-clock ph-bold ph-lg"></i>
							{{ i18n.ts.recentPosts }}
						</template>
						<MkPagination v-slot="{ items }" :pagination="otherPostsPagination">
							<MkCategoryPreview v-for="category in items" :key="category.id" :category="category" class="_gap" />
						</MkPagination>
					</MkContainer>
				</div>
				<MkError v-else-if="error" @retry="fetchCategory()" />
				<MkLoading v-else />
			</transition>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ユーザーが作成した絵文字カテゴリの詳細表示。
 *
 * @remarks
 * - 見出しは {@link MkEyeCatchHeader} をページの詳細画面と共用する
 *
 * @public
 */
import { computed, watch } from "vue";
import XCategory from "@/components/MkCategory.vue";
import MkButton from "@/components/MkButton.vue";
import MkEyeCatchHeader from "@/components/MkEyeCatchHeader.vue";
import MkCategoryFollowButton from "@/components/MkCategoryFollowButton.vue";
import * as os from "@/os";
import { url } from "@/config";
import MkFollowButton from "@/components/MkFollowButton.vue";
import MkContainer from "@/components/MkContainer.vue";
import MkPagination from "@/components/MkPagination.vue";
import MkCategoryPreview from "@/components/MkCategoryPreview.vue";
import { i18n } from "@/i18n";
import copyToClipboard from "@/scripts/copy-to-clipboard";
import { definePageMetadata } from "@/scripts/page-metadata";
import { shareAvailable } from "@/scripts/share-available";
import JSON5 from "json5";
import { fetchCustomCategory } from "@/instance";
import { defaultStore } from "@/store";

const props = defineProps<{
	categoryId: string;
	username: string;
}>();

let category = $ref(null);
let error = $ref(null);

const followCategories = $computed(defaultStore.makeGetterSetter("followCategories"));

const otherPostsPagination = {
	endpoint: "users/categories" as const,
	limit: 6,
	params: computed(() => ({
		userId: category.user.id,
	})),
};

const path = $computed(() => `${props.username}/${props.categoryId}`);

function fetchCategory() {
	category = null;
	os.api("categories/show", {
		categoryId: props.categoryId,
	})
		.then((_category) => {
			category = _category;
		})
		.catch((err) => {
			error = err;
		});
}

function copyUrl() {
	copyToClipboard(`${url}/@${category.user.username}/categories/${category.id}`);
	os.success();
}

function downloadCategory() {
	const href = $computed(() => {
		return URL.createObjectURL(
			new Blob([JSON5.stringify(category.contents, null, 2)], {
				type: "application/json",
			}),
		);
	});
	const a = document.createElement("a");
	a.href = href;
	a.download = `${category.id}.json`;
	a.click();
}

function share() {
	navigator.share({
		title: category.title ?? category.name,
		text: category.summary,
		url: `${url}/@${category.user.username}/categories/${category.id}`,
	});
}

function shareWithNote() {
	os.post({
		initialText: `${category.title || category.name} ${url}/@${category.user.username}/categories/${category.id}`,
		instant: true,
	});
}

watch(() => path, fetchCategory, { immediate: true });

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata(
	computed(() =>
		category
			? {
					title: category.title || category.name,
					avatar: category.user,
					path: `/@${category.user.username}/categories/${category.name}`,
					share: {
						title: category.title || category.name,
						text: category.summary,
					},
				}
			: null,
	),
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
		> * {
			margin: 1rem;
		}

		> .header {
			margin: 0;

			h1 {
				margin: 0 0 0.75rem 0;
				overflow-wrap: anywhere;
			}

			.menu-actions {
				display: flex;
				align-items: center;
				gap: 0.25rem;
				width: fit-content;
				padding: 0.5rem;
				border-radius: 1.5rem;
				background: rgba(0, 0, 0, 0.45);

				> .menu {
					// ボタンとリンクが混ざるため、中央でそろえてアイコンの上下のずれを防ぐ
					display: inline-flex;
					align-items: center;
					justify-content: center;
					flex-shrink: 0;
					width: 1.9375rem;
					height: 1.9375rem;
					color: #fff;
				}
			}
		}

		> .content {
			padding: 1rem 0;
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
			align-items: center;
			margin-top: 1rem;
			padding: 1rem 0;
			border-top: solid 0.03125rem var(--divider);

			> .like {
				> .button {
					--accent: #eb6f92;
					--X8: #eb6f92;
					--buttonBg: rgb(216 71 106 / 5%);
					--buttonHoverBg: rgb(216 71 106 / 10%);
					color: #eb6f92;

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

			> .user {
				margin-left: auto;
				display: flex;
				align-items: center;

				> .avatar {
					width: 2.5rem;
					height: 2.5rem;
				}

				> .name {
					margin: 0 0 0 0.75rem;
					font-size: 90%;
				}

				> .koudoku {
					margin-left: auto;
					margin: 1rem;
				}
			}
		}

		> .links {
			margin-top: 1rem;
			padding: 0.875rem 0;
			border-top: solid 0.03125rem var(--divider);

			> .link {
				margin-right: 2em;
			}
		}
	}
}
</style>
