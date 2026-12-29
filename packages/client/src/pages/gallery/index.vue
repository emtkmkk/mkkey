<template>
	<MkStickyContainer>
		<template #header
			><MkPageHeader
				v-model:tab="tab"
				:actions="headerActions"
				:tabs="headerTabs"
				:display-back-button="true"
		/></template>
		<MkSpacer :content-max="1200">
			<swiper
				:touch-angle="$store.state.swipeTouchAngle"
				:threshold="$store.state.swipeThreshold"
				:centeredSlides="$store.state.swipeCenteredSlides"
				:modules="[Virtual]"
				:space-between="20"
				:virtual="true"
				:allow-touch-move="!!defaultStore.state.swipeOnDesktop"
				@swiper="setSwiperRef"
				@slide-change="onSlideChange"
			>
				<swiper-slide>
					<div v-if="tab === 'recent'" class="slide">
						<MkPagination :pagination="recentPostsPagination">
							<template #empty>
								<div class="empty">
									<i class="ph-image-square ph-bold"></i>
									<p>{{ i18n.ts._gallery.emptyRecent }}</p>
									<MkButton
										v-if="$i"
										primary
										link
										to="/gallery/new"
										><i class="ph-plus ph-bold ph-lg"></i>
										{{ i18n.ts.postToGallery }}</MkButton
									>
								</div>
							</template>
							<template #default="{ items }">
								<MkGalleryPostGrid :posts="items" />
							</template>
						</MkPagination>
					</div>
				</swiper-slide>
				<swiper-slide>
					<div v-if="tab === 'popular'" class="slide">
						<!-- 最近いいねされた投稿が無ければ、見出しごと出さない -->
						<section
							v-if="featuredPosts.length > 0"
							class="section"
						>
							<h2>
								<i class="ph-fire-simple ph-bold ph-lg"></i>
								{{ i18n.ts._gallery.featured }}
							</h2>
							<MkGalleryPostGrid :posts="featuredPosts" />
						</section>
						<section class="section">
							<h2>
								<i class="ph-trend-up ph-bold ph-lg"></i>
								{{ i18n.ts._gallery.popular }}
							</h2>
							<MkPagination :pagination="popularPostsPagination">
								<template #empty>
									<div class="empty">
										<i class="ph-heart ph-bold"></i>
										<p>
											{{ i18n.ts._gallery.emptyPopular }}
										</p>
									</div>
								</template>
								<template #default="{ items }">
									<MkGalleryPostGrid :posts="items" />
								</template>
							</MkPagination>
						</section>
					</div>
				</swiper-slide>
				<swiper-slide v-if="$i">
					<div v-if="tab === 'liked'" class="slide">
						<MkPagination :pagination="likedPostsPagination">
							<template #empty>
								<div class="empty">
									<i class="ph-image-square ph-bold"></i>
									<p>{{ i18n.ts._gallery.emptyLiked }}</p>
								</div>
							</template>
							<template #default="{ items }">
								<MkGalleryPostGrid
									:posts="items.map((like) => like.post)"
								/>
							</template>
						</MkPagination>
					</div>
				</swiper-slide>
				<swiper-slide v-if="$i">
					<div v-if="tab === 'my'" class="slide">
						<MkButton class="new" primary link to="/gallery/new"
							><i class="ph-plus ph-bold ph-lg"></i>
							{{ i18n.ts.postToGallery }}</MkButton
						>
						<MkPagination :pagination="myPostsPagination">
							<template #empty>
								<div class="empty">
									<i class="ph-image-square ph-bold"></i>
									<p>{{ i18n.ts._gallery.emptyMy }}</p>
									<MkButton
										v-if="$i"
										primary
										link
										to="/gallery/new"
										><i class="ph-plus ph-bold ph-lg"></i>
										{{ i18n.ts.postToGallery }}</MkButton
									>
								</div>
							</template>
							<template #default="{ items }">
								<MkGalleryPostGrid :posts="items" />
							</template>
						</MkPagination>
					</div>
				</swiper-slide>
			</swiper>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ギャラリー一覧（新着・人気・いいねした投稿・自分の投稿）を表示するページ。
 *
 * @public
 */
import { watch } from "vue";
import { Virtual } from "swiper";
import { Swiper, SwiperSlide } from "swiper/vue";
import MkButton from "@/components/MkButton.vue";
import MkPagination from "@/components/MkPagination.vue";
import MkGalleryPostGrid from "@/components/MkGalleryPostGrid.vue";
import * as os from "@/os";
import { definePageMetadata } from "@/scripts/page-metadata";
import { i18n } from "@/i18n";
import { useRouter } from "@/router";
import { defaultStore } from "@/store";
import { $i } from "@/account";
import "swiper/scss";
import "swiper/scss/virtual";

const router = useRouter();

const tabs = $computed(() =>
	$i ? ["recent", "popular", "liked", "my"] : ["recent", "popular"]
);
let tab = $ref("recent");
watch($$(tab), () => syncSlide(tabs.indexOf(tab)));
watch(
	$$(tabs),
	(newTabs) => {
		if (!newTabs.includes(tab)) {
			tab = newTabs[0];
		}
	},
	{ immediate: true }
);

const recentPostsPagination = {
	endpoint: "gallery/posts" as const,
	limit: 24,
};
const popularPostsPagination = {
	endpoint: "gallery/popular" as const,
	limit: 10,
	// この API はページ送りに対応していない（いいねの多い順に 10 件を返すだけ）
	noPaging: true,
};
const myPostsPagination = {
	endpoint: "i/gallery/posts" as const,
	limit: 24,
};
const likedPostsPagination = {
	endpoint: "i/gallery/likes" as const,
	limit: 24,
};

/** 直近 3 日間に投稿されて、いいねの付いた投稿 */
let featuredPosts = $ref([]);

watch(
	$$(tab),
	async () => {
		if (tab !== "popular") return;
		featuredPosts = await os.api("gallery/featured");
	},
	{ immediate: true }
);

const headerActions = $computed(() =>
	$i
		? [
				{
					icon: "ph-plus ph-bold ph-lg",
					text: i18n.ts.postToGallery,
					handler: () => {
						router.push("/gallery/new");
					},
				},
		  ]
		: []
);

const headerTabs = $computed(() => {
	const result = [
		{
			key: "recent",
			title: i18n.ts._gallery.recent,
			icon: "ph-clock ph-bold ph-lg",
		},
		{
			key: "popular",
			title: i18n.ts._gallery.popular,
			icon: "ph-fire-simple ph-bold ph-lg",
		},
	];
	if ($i) {
		result.push(
			{
				key: "liked",
				title: i18n.ts._gallery.liked,
				icon: "ph-heart ph-bold ph-lg",
			},
			{
				key: "my",
				title: i18n.ts._gallery.my,
				icon: "ph-crown-simple ph-bold ph-lg",
			}
		);
	}
	return result;
});

definePageMetadata({
	title: i18n.ts.gallery,
	icon: "ph-image-square ph-bold ph-lg",
});

let swiperRef = null;

function setSwiperRef(swiper) {
	swiperRef = swiper;
	syncSlide(tabs.indexOf(tab));
}

function onSlideChange() {
	tab = tabs[swiperRef.activeIndex];
}

function syncSlide(index) {
	if (swiperRef == null) return;
	swiperRef.slideTo(index);
}
</script>

<style lang="scss" scoped>
.slide {
	> .new {
		margin: 0 auto var(--margin) auto;
	}

	> .section {
		& + .section {
			margin-top: 2rem;
		}

		> h2 {
			margin: 0 0 0.75rem 0;
			font-size: 1em;
		}
	}
}

.empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 3rem 1rem;
	text-align: center;

	> i {
		font-size: 2.5rem;
		opacity: 0.5;
	}

	> p {
		margin: 0.75rem 0 1.25rem 0;
		opacity: 0.8;
	}
}
</style>
