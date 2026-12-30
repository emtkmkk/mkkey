import { computed, ref, reactive } from "vue";
import { $i, openAccountMenu as openAccountMenu_ } from "./account";
import { search } from "@/scripts/search";
import { sleep } from "@/scripts/sleep";
import { isYearReviewPeriod } from "@/scripts/year-review-period";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { ui } from "@/config";
import { unisonReload } from "@/scripts/unison-reload";
import { defaultStore } from "@/store";
import { instance } from "@/instance";
import { host } from "@/config";
import XTutorial from "@/components/MkTutorialDialog.vue";

export const navbarItemDef = reactive({
	timeline: {
		title: "timeline",
		icon: "ph-house ph-bold ph-lg",
		onlyDesktop: true,
		show: computed(() => $i != null),
		to: "/",
	},
	notifications: {
		title: "notifications",
		icon: "ph-bell ph-bold ph-lg",
		show: computed(() => $i != null),
		onlyDesktop: true,
		indicated: computed(() => $i?.hasUnreadNotification),
		to: "/my/notifications",
	},
	messaging: {
		title: "messaging",
		icon: "ph-chats-teardrop ph-bold ph-lg",
		show: computed(() => $i != null),
		indicated: computed(() => $i?.hasUnreadMessagingMessage),
		to: "/my/messaging",
	},
	drive: {
		title: "drive",
		icon: "ph-cloud ph-bold ph-lg",
		show: computed(() => $i != null),
		to: "/my/drive",
	},
	followRequests: {
		title: "followRequests",
		icon: "ph-hand-waving ph-bold ph-lg",
		show: computed(
			() =>
				$i?.isLocked ||
				$i?.isSlientLocked ||
				$i?.hasPendingReceivedFollowRequest,
		),
		indicated: computed(
			() =>
				$i?.isLocked &&
				$i?.hasPendingReceivedFollowRequest &&
				!defaultStore.state.disableRequestNotification,
		),
		to: "/my/follow-requests",
	},
	explore: {
		title: "explore",
		icon: "ph-compass ph-bold ph-lg",
		to: "/explore",
	},
	announcements: {
		title: "announcements",
		icon: "ph-megaphone-simple ph-bold ph-lg",
		indicated: computed(() => $i?.hasUnreadAnnouncement),
		to: "/announcements",
	},
	search: {
		title: "search",
		icon: "ph-magnifying-glass ph-bold ph-lg",
		action: () => search(),
	},
	lists: {
		title: "lists",
		icon: "ph-list-bullets ph-bold ph-lg",
		show: computed(() => $i != null),
		to: "/my/lists",
	},
	/*
	groups: {
		title: 'groups',
		icon: 'ph-users-three ph-bold ph-lg',
		show: computed(() => $i != null),
		to: '/my/groups',
	},
	*/
	antennas: {
		title: "antennas",
		icon: "ph-flying-saucer ph-bold ph-lg",
		show: computed(() => $i != null),
		to: "/my/antennas",
	},
	emojiImportRequests: {
		title: "emojiImportRequests",
		icon: "ph-smiley-sticker ph-bold ph-lg",
		show: computed(() => $i != null),
		// NOTE: キー名は保存済みのナビゲーション設定が参照しているので変えない。行き先だけ新しいページにする
		to: "/emoji-requests",
	},
	yearReview: {
		title: "yearReview",
		icon: "ph-confetti ph-bold ph-lg",
		// 年末年始だけ項目を出す
		show: computed(() => $i != null && isYearReviewPeriod()),
		to: "/my/year-review",
	},
	favorites: {
		title: "favorites",
		icon: "ph-bookmark-simple ph-bold ph-lg",
		show: computed(() => $i != null),
		to: "/my/favorites",
	},
	pages: {
		title: "pages",
		icon: "ph-file-text ph-bold ph-lg",
		to: "/pages",
	},
	gallery: {
		title: "gallery",
		icon: "ph-image-square ph-bold ph-lg",
		to: "/gallery",
	},
	clips: {
		title: "clip",
		icon: "ph-paperclip ph-bold ph-lg",
		show: computed(() => $i != null),
		to: "/my/clips",
	},
	categories: {
		title: "categories",
		icon: "ph-folder-user ph-bold ph-lg",
		to: "/categories",
	},
	channels: {
		title: "channel",
		icon: "ph-television ph-bold ph-lg",
		to: "/channels",
	},
	groups: {
		title: "groups",
		icon: "ph-users-three ph-bold ph-lg",
		to: "/my/groups",
	},
	sleep: {
		title: "sleep",
		icon: "ph-moon-stars ph-bold ph-lg",
		action: () => sleep(),
	},
	changeAccount: {
		title: "changeAccount",
		icon: "ph-users ph-bold ph-lg",
		action: (ev) => {
			openAccountMenu_(
				{
					withExtraOperation: true,
				},
				ev,
			);
		},
	},
	ui: {
		title: "switchUi",
		icon: "ph-layout ph-bold ph-lg",
		action: (ev) => {
			os.popupMenu(
				[
					{
						text: i18n.ts.default,
						active: ui === "default" || ui === null,
						action: () => {
							localStorage.setItem("ui", "default");
							unisonReload();
						},
					},
					{
						text: i18n.ts.deck,
						active: ui === "deck",
						action: () => {
							localStorage.setItem("ui", "deck");
							unisonReload();
						},
					},
					{
						text: i18n.ts.classic,
						active: ui === "classic",
						action: () => {
							localStorage.setItem("ui", "classic");
							unisonReload();
						},
					},
				],
				ev.currentTarget ?? ev.target,
			);
		},
	},
	reload: {
		title: "reload",
		icon: "ph-arrows-clockwise ph-bold ph-lg",
		action: (ev) => {
			location.reload();
		},
	},
});
