/**
 * @packageDocumentation
 *
 * インスタンスのメタ情報（絵文字一覧含む）を取得する API エンドポイント。
 *
 * @remarks
 * - **API パス**: `meta`（GET `/api/meta` で呼び出し）
 * - 認証不要。インスタンス名・説明・絵文字一覧などを返す。
 * - 絵文字一覧は usageVisibility とモチーフでフィルタする。未認証は public/limited のみ。認証時はフォロー1クエリ＋メモリフィルタでモチーフ条件を適用。
 * - クライアント起動時に呼ばれるため、応答遅延を避けるようメインの DB 接続（通常ロール）を使用する。
 *
 * @see {@link define} エンドポイント登録
 * @internal
 */
import { IsNull, MoreThan, Not } from "typeorm";
import config from "@/config/index.js";
import { fetchMeta } from "@/misc/fetch-meta.js";
import { getMediaProxies } from "@/misc/media-proxy.js";
import { Ads, Emojis, Followings, RegistryItems, Users } from "@/models/index.js";
import { getEffectiveUsageVisibility } from "@/models/repositories/emoji.js";
import { MAX_NOTE_TEXT_LENGTH, MAX_CAPTION_TEXT_LENGTH } from "@/const.js";
import define from "../define.js";

export const meta = {
	tags: ["meta"],

	requireCredential: false,

	description:
		"インスタンスの公開情報を取得する。名前・説明・バージョン・URI・利用規約 URL・絵文字一覧・投稿文字数上限など。クライアントの起動時に呼ぶ想定。",

	res: {
		type: "object",
		optional: false,
		nullable: false,
		properties: {
			maintainerName: {
				type: "string",
				optional: false,
				nullable: true,
			},
			maintainerEmail: {
				type: "string",
				optional: false,
				nullable: true,
			},
			version: {
				type: "string",
				optional: false,
				nullable: false,
				example: config.version,
			},
			name: {
				type: "string",
				optional: false,
				nullable: false,
			},
			uri: {
				type: "string",
				optional: false,
				nullable: false,
				format: "url",
				example: "https://cluckey.example.com",
			},
			description: {
				type: "string",
				optional: false,
				nullable: true,
			},
			langs: {
				type: "array",
				optional: false,
				nullable: false,
				items: {
					type: "string",
					optional: false,
					nullable: false,
				},
			},
			tosUrl: {
				type: "string",
				optional: false,
				nullable: true,
			},
			repositoryUrl: {
				type: "string",
				optional: false,
				nullable: false,
				default: "https://github.com/emtkmkk/mkkey",
			},
			feedbackUrl: {
				type: "string",
				optional: false,
				nullable: false,
				default: "https://github.com/emtkmkk/mkkey/issues",
			},
			defaultDarkTheme: {
				type: "string",
				optional: false,
				nullable: true,
			},
			defaultLightTheme: {
				type: "string",
				optional: false,
				nullable: true,
			},
			disableRegistration: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			registrationMode: {
				type: "string",
				optional: false,
				nullable: false,
				enum: ["open", "approval", "inviteOnly"],
			},
			signupConfirmItems: {
				type: "array",
				optional: false,
				nullable: false,
				items: {
					type: "object",
					optional: false,
					nullable: false,
					properties: {
						text: { type: "string", optional: false, nullable: false },
						url: { type: "string", optional: false, nullable: true },
					},
				},
			},
			disableLocalTimeline: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			disableRecommendedTimeline: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			disableGlobalTimeline: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			driveCapacityPerLocalUserMb: {
				type: "number",
				optional: false,
				nullable: false,
			},
			driveCapacityPerRemoteUserMb: {
				type: "number",
				optional: false,
				nullable: false,
			},
			cacheRemoteFiles: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			emailRequiredForSignup: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableHcaptcha: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			hcaptchaSiteKey: {
				type: "string",
				optional: false,
				nullable: true,
			},
			enableRecaptcha: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			recaptchaSiteKey: {
				type: "string",
				optional: false,
				nullable: true,
			},
			swPublickey: {
				type: "string",
				optional: false,
				nullable: true,
			},
			mascotImageUrl: {
				type: "string",
				optional: false,
				nullable: false,
				default: "/assets/ai.png",
			},
			bannerUrl: {
				type: "string",
				optional: false,
				nullable: false,
			},
			errorImageUrl: {
				type: "string",
				optional: false,
				nullable: false,
				default: "https://xn--931a.moe/aiart/yubitun.png",
			},
			iconUrl: {
				type: "string",
				optional: false,
				nullable: true,
			},
			maxNoteTextLength: {
				type: "number",
				optional: false,
				nullable: false,
			},
			maxCaptionTextLength: {
				type: "number",
				optional: false,
				nullable: false,
			},
			emojis: {
				type: "array",
				optional: false,
				nullable: false,
				items: {
					type: "object",
					optional: false,
					nullable: false,
					properties: {
						id: {
							type: "string",
							optional: false,
							nullable: false,
							format: "id",
						},
						aliases: {
							type: "array",
							optional: false,
							nullable: false,
							items: {
								type: "string",
								optional: false,
								nullable: false,
							},
						},
						category: {
							type: "string",
							optional: false,
							nullable: true,
						},
						host: {
							type: "string",
							optional: false,
							nullable: true,
							description: "ローカルホストは `null` で表す。",
						},
						url: {
							type: "string",
							optional: false,
							nullable: false,
							format: "url",
						},
					},
				},
			},
			ads: {
				type: "array",
				optional: false,
				nullable: false,
				items: {
					type: "object",
					optional: false,
					nullable: false,
					properties: {
						place: {
							type: "string",
							optional: false,
							nullable: false,
						},
						url: {
							type: "string",
							optional: false,
							nullable: false,
							format: "url",
						},
						imageUrl: {
							type: "string",
							optional: false,
							nullable: false,
							format: "url",
						},
					},
				},
			},
			requireSetup: {
				type: "boolean",
				optional: false,
				nullable: false,
				example: false,
			},
			enableEmail: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableTwitterIntegration: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableGithubIntegration: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableDiscordIntegration: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableGoogleIntegration: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableSwarmIntegration: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			enableServiceWorker: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			translatorAvailable: {
				type: "boolean",
				optional: false,
				nullable: false,
			},
			proxyAccountName: {
				type: "string",
				optional: false,
				nullable: true,
			},
			mediaProxies: {
				type: "array",
				optional: false,
				nullable: false,
				description:
					"外部メディアプロキシの一覧。クライアントがプロキシの失敗時に別のプロキシへ切り替えるために使う。",
				items: {
					type: "string",
					optional: false,
					nullable: false,
				},
			},
			features: {
				type: "object",
				optional: true,
				nullable: false,
				properties: {
					registration: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					localTimeLine: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					recommendedTimeLine: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					globalTimeLine: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					elasticsearch: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					hcaptcha: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					recaptcha: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					turnstile: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					objectStorage: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					twitter: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					github: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					discord: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					serviceWorker: {
						type: "boolean",
						optional: false,
						nullable: false,
					},
					miauth: {
						type: "boolean",
						optional: true,
						nullable: false,
						default: true,
					},
				},
			},
			secureMode: {
				type: "boolean",
				optional: true,
				nullable: false,
				default: false,
			},
			privateMode: {
				type: "boolean",
				optional: true,
				nullable: false,
				default: false,
			},
			defaultReaction: {
				type: "string",
				optional: false,
				nullable: false,
				default: "⭐",
			},
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {
		detail: {
			type: "boolean",
			default: true,
			description: "詳細情報（絵文字・ピン留めページ等）を含めるか。true のとき詳細を返します。",
		},
	},
	required: [],
} as const;

export default define(meta, paramDef, async (ps, me) => {
	const instance = await fetchMeta(true);

	let noEmoji = false;

	if (Object.keys(ps ?? {})?.filter((x) => x !== "i").length === 0 && me) {
		const item = await RegistryItems.createQueryBuilder("item")
			.where("item.domain IS NULL")
			.andWhere("item.userId = :userId", { userId: me.id })
			.andWhere("item.key = 'externalOutputAllEmojis'")
			.andWhere("item.scope = :scope", { scope: ["client", "base"] })
			.getOne();

		if (item?.value) {
			noEmoji = true;
		}
	}

	let emojis = noEmoji
		? []
		: await Emojis.find({
				where: {
					host: IsNull(),
					oldEmoji: false,
				},
				order: {
					category: "ASC",
					name: "ASC",
				},
				cache: {
					id: "meta_emojis",
					milliseconds: 3600000, // 1 hour
				},
		  });

	// usageVisibility とモチーフでフィルタ（キャッシュ取得後のメモリ側）。認証時はフォロー1クエリでモチーフ判定
	let followeeIds: Set<string> = new Set();
	if (me && emojis.length > 0) {
		const needsFollowCheck = emojis.some(
			(x) => x.motifUserId != null && (x.motifUserMode ?? "any") === "follow",
		);
		if (needsFollowCheck) {
			const followings = await Followings.findBy({ followerId: me.id });
			followeeIds = new Set(followings.map((f) => f.followeeId));
		}
	}
	emojis = emojis.filter((x) => {
		const visibility = getEffectiveUsageVisibility(x);
		if (visibility === "private") return false;
		if (!me) {
			// 未認証: public / limited のみ
			if (visibility !== "public" && visibility !== "limited") return false;
		} else {
			// 認証済み: user の場合は許可ユーザのみ
			if (visibility === "user") {
				const allowed = x.allowedUserIds ?? [];
				if (!allowed.includes(me.id)) return false;
			}
		}
		// モチーフ: motifUserId 未設定 or motifUserMode === 'any' はそのまま
		const mode = x.motifUserMode ?? "any";
		if (x.motifUserId == null || mode === "any") return true;
		if (!me) return false; // follow/owner は認証必須
		if (mode === "follow") return followeeIds.has(x.motifUserId!);
		if (mode === "owner") return x.motifUserId === me.id;
		return true;
	});

	const ads = await Ads.find({
		where: {
			expiresAt: MoreThan(new Date()),
		},
	});

	const response: any = {
		maintainerName: instance.maintainerName,
		maintainerEmail: instance.maintainerEmail,

		version: config.version,

		name: instance.name,
		shortName: instance.name,
		uri: config.url,
		description: instance.description,
		langs: instance.langs,
		tosUrl: instance.ToSUrl,
		repositoryUrl: instance.repositoryUrl,
		feedbackUrl: instance.feedbackUrl,

		secureMode: instance.secureMode,
		privateMode: instance.privateMode,

		disableRegistration: instance.disableRegistration,
		registrationMode: instance.registrationMode,
		signupConfirmItems: instance.signupConfirmItems,
		disableLocalTimeline: instance.disableLocalTimeline,
		disableRecommendedTimeline: instance.disableRecommendedTimeline,
		disableGlobalTimeline: instance.disableGlobalTimeline,
		driveCapacityPerLocalUserMb: instance.localDriveCapacityMb,
		driveCapacityPerRemoteUserMb: instance.remoteDriveCapacityMb,
		emailRequiredForSignup: instance.emailRequiredForSignup,
		enableHcaptcha: instance.enableHcaptcha,
		hcaptchaSiteKey: instance.hcaptchaSiteKey,
		enableRecaptcha: instance.enableRecaptcha,
		recaptchaSiteKey: instance.recaptchaSiteKey,
		swPublickey: instance.swPublicKey,
		themeColor: instance.themeColor,
		mascotImageUrl: instance.mascotImageUrl,
		bannerUrl: instance.bannerUrl,
		errorImageUrl: instance.errorImageUrl,
		iconUrl: instance.iconUrl,
		faviconUrl: instance.iconUrl,
		backgroundImageUrl: instance.backgroundImageUrl,
		logoImageUrl: instance.logoImageUrl,
		privacyPolicyUrl: "",
		impressumUrl: "",
		maxNoteTextLength: MAX_NOTE_TEXT_LENGTH, // 後方互換性のため
		maxCaptionTextLength: MAX_CAPTION_TEXT_LENGTH,
		emojis:
			instance.privateMode && !me ? [] : await Emojis.packMany(emojis),
		defaultLightTheme: instance.defaultLightTheme,
		defaultDarkTheme: instance.defaultDarkTheme,
		ads:
			instance.privateMode && !me
				? []
				: ads.map((ad) => ({
						id: ad.id,
						url: ad.url,
						place: ad.place,
						ratio: ad.ratio,
						imageUrl: ad.imageUrl,
				  })),
		serverRules: [],
		enableEmail: instance.enableEmail,

		enableTwitterIntegration: instance.enableTwitterIntegration,
		enableGithubIntegration: instance.enableGithubIntegration,
		enableDiscordIntegration: instance.enableDiscordIntegration,
		enableGoogleIntegration: instance.enableGoogleIntegration,
		enableSwarmIntegration: instance.enableSwarmIntegration,

		enableServiceWorker: instance.enableServiceWorker,

		translatorAvailable:
			instance.deeplAuthKey != null || instance.libreTranslateApiUrl != null,
		defaultReaction: instance.defaultReaction,
		enableGuestTimeline: true,
		// 画像読み込みに失敗したとき、クライアントが別のプロキシへ切り替えるために渡す
		mediaProxies: getMediaProxies(),

		...(ps.detail
			? {
					pinnedPages: instance.privateMode && !me ? [] : instance.pinnedPages,
					pinnedClipId:
						instance.privateMode && !me ? [] : instance.pinnedClipId,
					cacheRemoteFiles: instance.cacheRemoteFiles,
					requireSetup:
						(await Users.countBy({
							host: IsNull(),
							isAdmin: true,
						})) === 0,
			  }
			: {}),
	};

	if (ps.detail) {
		if (!instance.privateMode || me) {
			// まとめ読み: proxy ユーザーを avatar/banner 付きで 1 回取得し hint で渡して drive_file の個別参照を避ける
			const proxyUser =
				instance.proxyAccountId != null
					? await Users.findOne({
							where: { id: instance.proxyAccountId },
							relations: { avatar: true, banner: true },
						})
					: null;
			const proxyAccount =
				proxyUser != null
					? await Users.pack(instance.proxyAccountId!, null, {}, {
							user: proxyUser,
						}).catch(() => null)
					: null;
			response.proxyAccountName = proxyAccount ? proxyAccount.username : null;
		}

		response.features = {
			registration: !instance.disableRegistration,
			localTimeLine: !instance.disableLocalTimeline,
			recommendedTimeline: !instance.disableRecommendedTimeline,
			globalTimeLine: !instance.disableGlobalTimeline,
			emailRequiredForSignup: instance.emailRequiredForSignup,
			elasticsearch: config.elasticsearch ? true : false,
			hcaptcha: instance.enableHcaptcha,
			recaptcha: instance.enableRecaptcha,
			turnstile: false,
			objectStorage: instance.useObjectStorage,
			twitter: instance.enableTwitterIntegration,
			github: instance.enableGithubIntegration,
			discord: instance.enableDiscordIntegration,
			google: instance.enableGoogleIntegration,
			swarm: instance.enableSwarmIntegration,
			serviceWorker: instance.enableServiceWorker,
			miauth: true,
		};
	}

	return response;
});
