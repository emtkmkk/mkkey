/**
 * @packageDocumentation
 *
 * ユーザー（UserLite / UserDetailed 等）の API 用パック済みスキーマ定義。
 *
 * @internal
 */
/** ユーザー簡易（UserLite）の API 用パック済みスキーマ。 */
export const packedUserLiteSchema = {
	type: "object",
	properties: {
		id: {
			type: "string",
			nullable: false,
			optional: false,
			format: "id",
			example: "xxxxxxxxxx",
			description: "ユーザーの ID。",
		},
		name: {
			type: "string",
			nullable: true,
			optional: false,
			example: "藍",
			description: "表示名。",
		},
		username: {
			type: "string",
			nullable: false,
			optional: false,
			example: "calc",
			description: "ユーザー名。",
		},
		host: {
			type: "string",
			nullable: true,
			optional: false,
			example: "misskey.example.com",
			description: "ローカルユーザーは null。",
		},
		avatarUrl: {
			type: "string",
			format: "url",
			nullable: true,
			optional: false,
			description: "アバター画像の URL。",
		},
		avatarBlurhash: {
			type: "any",
			nullable: true,
			optional: false,
			description: "アバターのブラーハッシュ。",
		},
		avatarColor: {
			type: "any",
			nullable: true,
			optional: false,
			default: null,
			description: "アバターの代表色。",
		},
		isAdmin: {
			type: "boolean",
			nullable: false,
			optional: true,
			default: false,
			description: "管理者か。",
		},
		isModerator: {
			type: "boolean",
			nullable: false,
			optional: true,
			default: false,
			description: "モデレーターか。",
		},
		isBot: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "Bot アカウントか。",
		},
		isCat: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "猫耳モードか。",
		},
		speakAsCat: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "にゃー語で投稿するか。",
		},
		isModerationWarning: {
			type: "boolean",
			nullable: false,
			optional: false,
			description: "モデレーション警告フラグ（false も常に送る）。",
		},
		isUsagePaused: {
			type: "boolean",
			nullable: false,
			optional: false,
			description: "一時利用停止（false も常に送る）。",
		},
		isDeleted: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "削除済み（論理削除）か。簡易版では true のときだけ送る。",
		},
		requireSigninToViewContents: {
			type: "boolean",
			nullable: false,
			optional: true,
			description:
				"未ログインの人にコンテンツの一覧を見せない設定か。簡易版では true のときだけ送る。",
		},
		/**
		 * CHANGED（2026-12-05）: 以前は `[{ name, url }]` の配列だった。Misskey 用の外部アプリと形をそろえるため Map 形式に変更。
		 */
		emojis: {
			type: "object",
			nullable: false,
			optional: false,
			description:
				"カスタム絵文字（名前→画像 URL）。Misskey と同じ形。例: `{ \"blobcat\": \"https://…\" }`",
		},
		onlineStatus: {
			type: "string",
			format: "url",
			nullable: true,
			// ノートに載るユーザーは閲覧者ごとの値を外した固定プロフィールをキャッシュしているため、
			// 未ログイン閲覧時はこのキーが無い（repositories/note.ts の stripVolatileUserFields 参照）
			optional: true,
			description: "オンライン状態。未ログインで見たノートのユーザーには含まれない。",
			enum: [
				"unknown",
				"online",
				"half-online",
				"active",
				"half-active",
				"offline",
				"half-sleeping",
				"sleeping",
				"deep-sleeping",
				"super-sleeping",
				"never-sleeping",
			],
		},
		notesCount: {
			type: "number",
			nullable: false,
			optional: true,
			description: "投稿数。",
		},
		fixedName: {
			type: "string",
			nullable: true,
			optional: true,
			description: "ユーザーが固定した表示名。未設定は null。",
		},
		// 閲覧者が付けたメモ・独自の表示名。無いときはキー自体を省く
		memo: {
			type: "string",
			nullable: false,
			optional: true,
			description: "閲覧者がこのユーザーに付けたメモ。無いときは省略。",
		},
		originalName: {
			type: "string",
			nullable: true,
			optional: true,
			description:
				"閲覧者が独自の表示名を付けているとき、name に入る前の元の表示名。付けていないときは省略。",
		},
		patron: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "ドライブ容量が上乗せされている支援者か（ローカルユーザーのみ）。",
		},
		monthlySupporter: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "今月の支援者か（ローカルユーザーのみ）。",
		},
		badgeRoles: {
			type: "array",
			nullable: false,
			optional: true,
			description: "名前の横に出すバッジ（ローカルユーザーのみ）。",
			items: {
				type: "object",
				nullable: false,
				optional: false,
				properties: {
					name: {
						type: "string",
						nullable: false,
						optional: false,
					},
					iconUrl: {
						type: "string",
						nullable: true,
						optional: false,
					},
					displayOrder: {
						type: "number",
						nullable: false,
						optional: false,
					},
				},
			},
		},
		instance: {
			type: "object",
			nullable: false,
			optional: true,
			description: "リモートユーザーの所属サーバー情報。ローカルユーザーは省略。",
			properties: {
				name: {
					type: "string",
					nullable: true,
					optional: false,
				},
				host: {
					type: "string",
					nullable: false,
					optional: false,
				},
				softwareName: {
					type: "string",
					nullable: true,
					optional: false,
				},
				softwareVersion: {
					type: "string",
					nullable: true,
					optional: false,
				},
				iconUrl: {
					type: "string",
					nullable: true,
					optional: false,
				},
				faviconUrl: {
					type: "string",
					nullable: true,
					optional: false,
				},
				themeColor: {
					type: "string",
					nullable: true,
					optional: false,
				},
				maxReactionsPerAccount: {
					type: "number",
					nullable: false,
					optional: false,
				},
			},
		},
		//#region relations
		// NOTE: 閲覧者との関係は detail の有無に関係なく（relation オプションがあれば）付くので、
		// UserDetailedNotMeOnly ではなく UserLite 側に置く（repositories/user.ts の pack 参照）
		isFollowing: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isFollowed: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		hasPendingFollowRequestFromYou: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		needsFollowReconfirm: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		followReconfirmReason: {
			type: "string",
			nullable: true,
			optional: true,
			enum: ["followRequestRejected", "wasForciblyUnfollowed"],
		},
		hasPendingFollowRequestToYou: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isBlocking: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isBlocked: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isMuted: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isRenoteMuted: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isPushMuted: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		isFollowBlocking: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		muteTypes: {
			type: "array",
			nullable: false,
			optional: true,
			items: {
				type: "string",
				enum: [
					"all",
					"note",
					"renote",
					"notification",
					"push",
					"reaction",
					"message",
					"follow",
				],
			},
		},
		muteExpiresAt: {
			type: "string",
			format: "date-time",
			nullable: true,
			optional: true,
		},
		// 閲覧者を招待した人なら true。そうでなければキー自体を省く
		isInviter: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		// フォロー中のときだけ付く、フォローされた人向けのメッセージ
		followedMessage: {
			type: "string",
			nullable: true,
			optional: true,
		},
		//#endregion
	},
} as const;

export const packedUserDetailedNotMeOnlySchema = {
	type: "object",
	properties: {
		url: {
			type: "string",
			format: "url",
			nullable: true,
			optional: false,
		},
		uri: {
			type: "string",
			format: "uri",
			nullable: true,
			optional: false,
		},
		movedToUri: {
			type: "string",
			format: "uri",
			nullable: true,
			optional: false,
		},
		alsoKnownAs: {
			type: "array",
			format: "uri",
			nullable: true,
			optional: false,
		},
		createdAt: {
			type: "string",
			nullable: false,
			optional: false,
			format: "date-time",
		},
		updatedAt: {
			type: "string",
			nullable: true,
			optional: false,
			format: "date-time",
		},
		lastFetchedAt: {
			type: "string",
			nullable: true,
			optional: false,
			format: "date-time",
		},
		// このサーバーの誰かがフォローしていて、投稿が届いている状態か（ローカルユーザーは常に true）
		isTracked: {
			type: "boolean",
			nullable: false,
			optional: true,
		},
		// isTracked が true のとき、途切れずに追跡している期間の開始時刻（最後に 0→1 人以上になった時刻。ローカルユーザーはアカウント作成日）
		trackedSince: {
			type: "string",
			nullable: true,
			optional: true,
			format: "date-time",
		},
		bannerUrl: {
			type: "string",
			format: "url",
			nullable: true,
			optional: false,
		},
		bannerBlurhash: {
			type: "any",
			nullable: true,
			optional: false,
		},
		bannerColor: {
			type: "any",
			nullable: true,
			optional: false,
			default: null,
		},
		isLocked: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		isSilenced: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		isSuspended: {
			type: "boolean",
			nullable: false,
			optional: false,
			example: false,
		},
		description: {
			type: "string",
			nullable: true,
			optional: false,
			example: "Hi masters, I am Ai!",
		},
		location: {
			type: "string",
			nullable: true,
			optional: false,
		},
		birthday: {
			type: "string",
			nullable: true,
			optional: false,
			example: "2018-03-12",
		},
		pinnedAge: {
			type: "number",
			nullable: true,
			optional: false,
			description: "ユーザーが固定した年齢（6-122）。未設定はnull",
		},
		lang: {
			type: "string",
			nullable: true,
			optional: false,
			example: "ja-JP",
		},
                fields: {
                        type: "array",
                        nullable: false,
                        optional: false,
                        items: {
                                type: "object",
                                nullable: false,
                                optional: false,
                                properties: {
                                        name: {
                                                type: "string",
                                                nullable: false,
                                                optional: false,
                                        },
                                        value: {
                                                type: "string",
                                                nullable: false,
                                                optional: false,
                                        },
                                },
                                maxLength: 4,
                        },
                },
                verifiedLinks: {
                        type: "array",
                        nullable: false,
                        optional: false,
                        items: {
                                type: "string",
                                nullable: false,
                                optional: false,
                                format: "url",
                        },
                },
                followersCount: {
                        type: "number",
                        nullable: false,
                        optional: false,
                },
		followingCount: {
			type: "number",
			nullable: false,
			optional: false,
		},
		notesCount: {
			type: "number",
			nullable: false,
			optional: false,
		},
		pinnedNoteIds: {
			type: "array",
			nullable: false,
			optional: false,
			items: {
				type: "string",
				nullable: false,
				optional: false,
				format: "id",
			},
		},
		pinnedNotes: {
			type: "array",
			nullable: false,
			optional: false,
			items: {
				type: "object",
				nullable: false,
				optional: false,
				ref: "Note",
			},
		},
		pinnedPageId: {
			type: "string",
			nullable: true,
			optional: false,
		},
		pinnedPage: {
			type: "object",
			nullable: true,
			optional: false,
			ref: "Page",
		},
		publicReactions: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		twoFactorEnabled: {
			type: "boolean",
			nullable: false,
			optional: false,
			default: false,
		},
		usePasswordLessLogin: {
			type: "boolean",
			nullable: false,
			optional: false,
			default: false,
		},
		securityKeys: {
			type: "boolean",
			nullable: false,
			optional: false,
			default: false,
		},
	},
} as const;

export const packedMeDetailedOnlySchema = {
	type: "object",
	properties: {
		avatarId: {
			type: "string",
			nullable: true,
			optional: false,
			format: "id",
		},
		bannerId: {
			type: "string",
			nullable: true,
			optional: false,
			format: "id",
		},
		injectFeaturedNote: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		receiveAnnouncementEmail: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		receiveUnreadSummaryEmail: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		alwaysMarkNsfw: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		autoSensitive: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		carefulBot: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		autoAcceptFollowed: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		noCrawle: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		preventAiLearning: {
			type: "boolean",
			nullable: true,
			optional: false,
		},
		isExplorable: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		isDeleted: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		accountDeletionScheduledAt: {
			type: "string",
			format: "date-time",
			nullable: true,
			optional: false,
			description: "アカウント削除の予約の予定日時。予約していなければ null。",
		},
		hideOnlineStatus: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadSpecifiedNotes: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadMentions: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadAnnouncement: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadAntenna: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadChannel: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadMessagingMessage: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasUnreadNotification: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		hasPendingReceivedFollowRequest: {
			type: "boolean",
			nullable: false,
			optional: false,
		},
		integrations: {
			type: "object",
			nullable: true,
			optional: false,
		},
		mutedWords: {
			type: "array",
			nullable: false,
			optional: false,
			items: {
				type: "array",
				nullable: false,
				optional: false,
				items: {
					type: "string",
					nullable: false,
					optional: false,
				},
			},
		},
		mutedInstances: {
			type: "array",
			nullable: true,
			optional: false,
			items: {
				type: "string",
				nullable: false,
				optional: false,
			},
		},
		mutingNotificationTypes: {
			type: "array",
			nullable: true,
			optional: false,
			items: {
				type: "string",
				nullable: false,
				optional: false,
			},
		},
		emailNotificationTypes: {
			type: "array",
			nullable: true,
			optional: false,
			items: {
				type: "string",
				nullable: false,
				optional: false,
			},
		},
		needsModerationWarningPopup: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "警告ポップアップを表示すべきときのみ true（/i で付与）。",
		},
		hideMutedAndBlockedUserReactions: {
			type: "boolean",
			nullable: false,
			optional: false,
			description:
				"ミュート・双方向ブロック対象のリアクションを表示件数から差し引くか。",
		},
		showWarnedUsersInPublicTimeline: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "公開TLで警告投稿を見る設定が ON のときのみ。",
		},
		showWarnedUsersInPublicTimelineEffective: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "実効が true のときのみ（ログイン時は生設定と同値）。",
		},
		receiveReactionsFromNonFollowedWarnedUsers: {
			type: "boolean",
			nullable: false,
			optional: true,
			description: "警告ユーザからのリアクション受容が ON のときのみ。",
		},
		//#region secrets
		email: {
			type: "string",
			nullable: true,
			optional: true,
		},
		emailVerified: {
			type: "boolean",
			nullable: true,
			optional: true,
		},
		securityKeysList: {
			type: "array",
			nullable: false,
			optional: true,
			items: {
				type: "object",
				nullable: false,
				optional: false,
			},
		},
		//#endregion
	},
} as const;

export const packedUserDetailedNotMeSchema = {
	type: "object",
	allOf: [
		{
			type: "object",
			ref: "UserLite",
		},
		{
			type: "object",
			ref: "UserDetailedNotMeOnly",
		},
	],
} as const;

export const packedMeDetailedSchema = {
	type: "object",
	allOf: [
		{
			type: "object",
			ref: "UserLite",
		},
		{
			type: "object",
			ref: "UserDetailedNotMeOnly",
		},
		{
			type: "object",
			ref: "MeDetailedOnly",
		},
	],
} as const;

export const packedUserDetailedSchema = {
	oneOf: [
		{
			type: "object",
			ref: "UserDetailedNotMe",
		},
		{
			type: "object",
			ref: "MeDetailed",
		},
	],
} as const;

export const packedUserSchema = {
	oneOf: [
		{
			type: "object",
			ref: "UserLite",
		},
		{
			type: "object",
			ref: "UserDetailed",
		},
	],
} as const;
