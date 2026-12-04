/**
 * @packageDocumentation
 *
 * Nodeinfo 2.0/2.1 のエンドポイント。インスタンス情報・統計を返す。
 *
 * @remarks
 * - **役割**: `/nodeinfo/2.0` と `/nodeinfo/2.1` を提供。ユーザー数・投稿数・ソフトウェア情報等を返す。well-known からリンクされる。
 *
 * @see {@link well-known} nodeinfo リンク
 * @see {@link server/index} マウント元
 * @internal
 */
import Router from "@koa/router";
import config from "@/config/index.js";
import { fetchMeta } from "@/misc/fetch-meta.js";
import { Users } from "@/models/index.js";
import { IsNull, MoreThan } from "typeorm";
import {
	MAX_NOTE_TEXT_LENGTH,
	MAX_CAPTION_TEXT_LENGTH,
	MAX_REACTION_PER_ACCOUNT,
} from "@/const.js";
import { Cache } from "@/misc/cache.js";
import { CACHE_MAX_SINGLETON } from "@/misc/cache-limits.js";
import { getLocalNotesCount } from "@/services/note/local-notes-count-cache.js";

const router = new Router();

const nodeinfo2_1path = "/nodeinfo/2.1";
const nodeinfo2_0path = "/nodeinfo/2.0";

// cleo 向け: ここは http のままにすること。変更すると不具合になる。
export const links = [
	{
		rel: "http://nodeinfo.diaspora.software/ns/schema/2.1",
		href: config.url + nodeinfo2_1path,
	},
	{
		rel: "http://nodeinfo.diaspora.software/ns/schema/2.0",
		href: config.url + nodeinfo2_0path,
	},
];

const nodeinfo2 = async () => {
	const now = Date.now();
	const [meta, total, activeHalfyear, activeMonth, localPosts] =
		await Promise.all([
			fetchMeta(true),
			Users.count({ where: { host: IsNull(), isDeleted: false } }),
			Users.count({
				where: {
					host: IsNull(),
					lastActiveDate: MoreThan(new Date(now - 15552000000)),
					isDeleted: false,
				},
			}),
			Users.count({
				where: {
					host: IsNull(),
					lastActiveDate: MoreThan(new Date(now - 2592000000)),
					isDeleted: false,
				},
			}),
			getLocalNotesCount(),
		]);

	const proxyAccount = meta.proxyAccountId
		? await Users.pack(meta.proxyAccountId).catch(() => null)
		: null;

	return {
		software: {
			name: "cluckey",
			version: config.version,
			repository: meta.repositoryUrl,
			homepage: "https://mkkey.net/",
		},
		protocols: ["activitypub"],
		services: {
			inbound: [] as string[],
			outbound: ["atom1.0", "rss2.0"],
		},
		// 承認制でも申請は受け付けているので、招待のみのときだけ閉じていると伝える
		openRegistrations: meta.registrationMode !== "inviteOnly",
		usage: {
			users: { total, activeHalfyear, activeMonth },
			localPosts,
			localComments: 0,
		},
		metadata: {
			nodeName: meta.name,
			nodeDescription: meta.description,
			maintainer: {
				name: meta.maintainerName,
				email: meta.maintainerEmail,
			},
			langs: meta.langs,
			tosUrl: meta.ToSUrl,
			repositoryUrl: meta.repositoryUrl,
			feedbackUrl: meta.feedbackUrl,
			disableRegistration: meta.disableRegistration,
			disableLocalTimeline: meta.disableLocalTimeline,
			disableRecommendedTimeline: meta.disableRecommendedTimeline,
			disableGlobalTimeline: meta.disableGlobalTimeline,
			emailRequiredForSignup: meta.emailRequiredForSignup,
			enableHcaptcha: meta.enableHcaptcha,
			enableRecaptcha: meta.enableRecaptcha,
			maxNoteTextLength: MAX_NOTE_TEXT_LENGTH,
			maxCaptionTextLength: MAX_CAPTION_TEXT_LENGTH,
			maxReactionsPerAccount: MAX_REACTION_PER_ACCOUNT,
			enableTwitterIntegration: meta.enableTwitterIntegration,
			enableGithubIntegration: meta.enableGithubIntegration,
			enableDiscordIntegration: meta.enableDiscordIntegration,
			enableEmail: meta.enableEmail,
			enableServiceWorker: meta.enableServiceWorker,
			proxyAccountName: proxyAccount ? proxyAccount.username : null,
			themeColor: meta.themeColor || "#31748f",
			features: ["emoji_reaction", "quote", "status_reference", "circle"],
		},
	};
};

const cache = new Cache<Awaited<ReturnType<typeof nodeinfo2>>>(1000 * 60 * 10, {
	maxEntries: CACHE_MAX_SINGLETON,
	scopeName: "nodeinfo",
});

router.get(nodeinfo2_1path, async (ctx) => {
	const base = await cache.fetch(null, () => nodeinfo2());

	ctx.body = { version: "2.1", ...base };
	ctx.set("Cache-Control", "public, max-age=600");
});

router.get(nodeinfo2_0path, async (ctx) => {
	const base = await cache.fetch(null, () => nodeinfo2());
	const software = { ...base.software, repository: undefined };

	// 2.0 応答だけ repository を除外し、2.1 と共有するキャッシュ本体は変更しない。
	ctx.body = { version: "2.0", ...base, software };
	ctx.set("Cache-Control", "public, max-age=600");
});

export default router;
