<template>
	<div class="mk-app">
		<div v-if="!narrow && !root" class="side">
			<XKanban class="kanban" full />
		</div>

		<div class="main">
			<XKanban v-if="narrow && !root" class="banner" :powered-by="root" />

			<div class="contents">
				<XHeader v-if="!root" class="header" :info="pageInfo" />
				<main>
					<RouterView />
				</main>
				<div v-if="!root" class="powered-by">
					<b
						><MkA to="/">{{ host }}</MkA></b
					>
					<!--<small
						>Powered by
						<a href="https://calckey.org/" target="_blank"
							>Cluckey</a
						></small
					>-->
				</div>
			</div>
		</div>

		<transition :name="$store.state.animation ? 'tray-back' : ''">
			<div
				v-if="showMenu"
				class="menu-back _modalBg"
				@click="showMenu = false"
				@touchstart.passive="showMenu = false"
			></div>
		</transition>

		<transition :name="$store.state.animation ? 'tray' : ''">
			<div v-if="showMenu" class="menu">
				<MkA to="/" class="link" active-class="active"
					><i class="ph-house ph-bold ph-lg icon"></i
					>{{ i18n.ts.home }}</MkA
				>
				<MkA to="/explore" class="link" active-class="active"
					><i class="ph-compass ph-bold ph-lg icon"></i
					>{{ i18n.ts.explore }}</MkA
				>
				<MkA to="/channels" class="link" active-class="active"
					><i class="ph-television ph-bold ph-lg icon"></i
					>{{ i18n.ts.channel }}</MkA
				>
				<MkA to="/pages" class="link" active-class="active"
					><i class="ph-file-text ph-bold ph-lg icon"></i
					>{{ i18n.ts.pages }}</MkA
				>
				<MkA to="/gallery" class="link" active-class="active"
					><i class="ph-image-square ph-bold ph-lg icon"></i
					>{{ i18n.ts.gallery }}</MkA
				>
				<div class="action">
					<button class="_buttonPrimary" @click="signup()">
						{{ signupButtonLabel() }}
					</button>
					<button class="_button" @click="signin()">
						{{ i18n.ts.login }}
					</button>
				</div>
			</div>
		</transition>
	</div>
</template>

<script lang="ts" setup>
import { ComputedRef, onMounted, provide } from "vue";
import XHeader from "./header.vue";
import XKanban from "./kanban.vue";
import { host, instanceName } from "@/config";
import { search } from "@/scripts/search";
import * as os from "@/os";
import { instance } from "@/instance";
import MkPagination from "@/components/MkPagination.vue";
import XSigninDialog from "@/components/MkSigninDialog.vue";
import XSignupDialog from "@/components/MkSignupDialog.vue";
import MkButton from "@/components/MkButton.vue";
import { ColdDeviceStorage, defaultStore } from "@/store";
import { mainRouter } from "@/router";
import {
	scrollContainerKey,
	createWindowScrollContainer,
	setScrollContainerApi,
} from "@/scripts/scroll-container";
import {
	PageMetadata,
	provideMetadataReceiver,
	setPageMetadata,
} from "@/scripts/page-metadata";
import { i18n } from "@/i18n";
import { signupButtonLabel } from "@/scripts/signup-label";

const DESKTOP_THRESHOLD = 1000;

let pageMetadata = $ref<null | ComputedRef<PageMetadata>>();

provide("router", mainRouter);
const scrollContainer = createWindowScrollContainer();
setScrollContainerApi(scrollContainer);
provide(scrollContainerKey, scrollContainer);
provideMetadataReceiver((info) => {
	pageMetadata = info;
	if (pageMetadata.value) {
		document.title = `${pageMetadata.value.title} | ${instanceName}`;
	}
});

const announcements = {
	endpoint: "announcements",
	limit: 10,
};
const isTimelineAvailable =
	!instance.disableLocalTimeline ||
	!instance.disableRecommendedTimeline ||
	!instance.disableGlobalTimeline;
let showMenu = $ref(false);
let isDesktop = $ref(window.innerWidth >= DESKTOP_THRESHOLD);
let narrow = $ref(window.innerWidth < 1280);
let meta = $ref();

const keymap = $computed(() => {
	return {
		d: () => {
			if (ColdDeviceStorage.get("syncDeviceDarkMode")) return;
			defaultStore.set("darkMode", !defaultStore.state.darkMode);
		},
		s: search,
	};
});

const root = $computed(() => mainRouter.currentRoute.value.name === "index");

os.api("meta", { detail: true }).then((res) => {
	meta = res;
});

function signin() {
	os.popup(
		XSigninDialog,
		{
			autoSet: true,
		},
		{},
		"closed"
	);
}

function signup() {
	os.popup(
		XSignupDialog,
		{
			autoSet: true,
		},
		{},
		"closed"
	);
}

onMounted(() => {
	if (!isDesktop) {
		window.addEventListener(
			"resize",
			() => {
				if (window.innerWidth >= DESKTOP_THRESHOLD) isDesktop = true;
			},
			{ passive: true }
		);
	}
});

defineExpose({
	showMenu: $$(showMenu),
});
</script>

<style lang="scss" scoped>
.tray-enter-active,
.tray-leave-active {
	opacity: 1;
	transform: translateX(0);
	transition: transform 300ms cubic-bezier(0.23, 1, 0.32, 1),
		opacity 300ms cubic-bezier(0.23, 1, 0.32, 1);
}
.tray-enter-from,
.tray-leave-active {
	opacity: 0;
	transform: translateX(-15rem);
}

.tray-back-enter-active,
.tray-back-leave-active {
	opacity: 1;
	transition: opacity 300ms cubic-bezier(0.23, 1, 0.32, 1);
}
.tray-back-enter-from,
.tray-back-leave-active {
	opacity: 0;
}

.mk-app {
	display: flex;
	min-height: calc(var(--vh, 1vh) * 100);
	background-position: center;
	background-size: cover;
	background-attachment: fixed;

	> .side {
		width: 31.25rem;
		height: calc(var(--vh, 1vh) * 100);

		> .kanban {
			position: fixed;
			top: 0;
			left: 0;
			width: 31.25rem;
			height: calc(var(--vh, 1vh) * 100);
			overflow: auto;
		}
	}

	> .main {
		flex: 1;
		min-width: 0;

		> .banner {
		}

		> .contents {
			position: relative;
			z-index: 1;

			> .powered-by {
				padding: 1.75rem;
				font-size: 0.875rem;
				text-align: center;
				border-top: 0.0625rem solid var(--divider);

				> small {
					display: block;
					margin-top: 0.5rem;
					opacity: 0.5;
				}
			}
		}
	}

	> .menu-back {
		position: fixed;
		z-index: 1001;
		top: 0;
		left: 0;
		width: 100vw;
		height: calc(var(--vh, 1vh) * 100);
	}

	> .menu {
		position: fixed;
		z-index: 1001;
		top: 0;
		left: 0;
		width: 15rem;
		height: calc(var(--vh, 1vh) * 100);
		background: var(--panel);

		> .link {
			display: block;
			padding: 1rem;

			> .icon {
				margin-right: 1em;
			}
		}

		> .action {
			padding: 1rem;

			> button {
				display: block;
				width: 100%;
				padding: 0.625rem;
				box-sizing: border-box;
				text-align: center;
				border-radius: 999px;

				&._button {
					background: var(--panel);
				}

				&:first-child {
					margin-bottom: 1rem;
				}
			}
		}
	}
}
</style>
