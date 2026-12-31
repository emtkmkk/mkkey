/**
 * @packageDocumentation
 *
 * Calckey APIが返す主要エンティティ型を定義する。
 *
 * @public
 */
export type ID = string;
export type DateString = string;

/** ユーザー単位ミュートで選択できる対象範囲。 */
export type MuteType =
	| "all"
	| "note"
	| "renote"
	| "notification"
	| "push"
	| "reaction"
	| "message"
	| "follow";

type TODO = Record<string, any>;

// NOTE: 極力この型を使うのは避け、UserLite か UserDetailed か明示するように
export type User = UserLite | UserDetailed;

export type UserLite = {
	id: ID;
	username: string;
	host: string | null;
	name: string;
	onlineStatus:
		| "unknown"
		| "online"
		| "half-online"
		| "active"
		| "half-active"
		| "offline"
		| "half-sleeping"
		| "sleeping"
		| "deep-sleeping"
		| "super-sleeping";
	avatarUrl: string;
	avatarBlurhash: string;
	alsoKnownAs: string[];
	movedToUri: any;
	/** プロフィールに付いたカスタム絵文字。配列形式と Map 形式のどちらでも届く（{@link AttachedEmojis}） */
	emojis: AttachedEmojis;
	instance?: {
		name: Instance["name"];
		softwareName: Instance["softwareName"];
		softwareVersion: Instance["softwareVersion"];
		iconUrl: Instance["iconUrl"];
		faviconUrl: Instance["faviconUrl"];
		themeColor: Instance["themeColor"];
	};
	isModerationWarning: boolean;
	isUsagePaused: boolean;
	/** 削除済み（論理削除）か。true のときだけ送られる */
	isDeleted?: boolean;
	/** 未ログインの人にコンテンツの一覧を見せない設定か。簡易版では true のときだけ送られる */
	requireSigninToViewContents?: boolean;
};

/**
 * プロフィールに表示するバッジ（支援者・港から移住・周年など）。
 * `emoji`（カスタム絵文字/Unicode絵文字）または `icon`（Phosphor クラス、管理人/モデレーター等）のどちらかを持つ。
 */
export type UserBadge = {
	id?: string;
	key: string;
	name: string;
	emoji?: string;
	icon?: string;
	color?: string;
	/** バッジの説明文（動的な内容を含む場合はサーバー側で埋め込む。例: 周年バッジの現在の年数） */
	description?: string;
	showBadgeNote?: boolean;
};

export type UserDetailed = UserLite & {
	bannerBlurhash: string | null;
	bannerColor: string | null;
	bannerUrl: string | null;
	birthday: string | null;
	pinnedAge: number | null;
	createdAt: DateString;
	description: string | null;
        ffVisibility: "public" | "followers" | "private";
        fields: { name: string; value: string }[];
        verifiedLinks: string[];
        followersCount: number;
	followingCount: number;
	hasPendingFollowRequestFromYou: boolean;
	hasPendingFollowRequestToYou: boolean;
	needsFollowReconfirm?: boolean;
	followReconfirmReason?: "followRequestRejected" | "wasForciblyUnfollowed";
	isAdmin: boolean;
	isBlocked: boolean;
	isBlocking: boolean;
	isBot: boolean;
	isCat: boolean;
	isFollowed: boolean;
	isFollowing: boolean;
	isLocked: boolean;
	isModerator: boolean;
	isMuted: boolean;
	isRenoteMuted: boolean;
	isPushMuted: boolean;
	isFollowBlocking?: boolean;
	muteTypes?: MuteType[];
	muteExpiresAt?: DateString | null;
	isSilenced: boolean;
	isSuspended: boolean;
	lang: string | null;
	lastFetchedAt?: DateString;
	/** このサーバーの誰かがフォローしていて、投稿が届いている状態か（ローカルユーザーは常に true） */
	isTracked?: boolean;
	/** isTracked が true のとき、途切れずに追跡している期間の開始時刻（最後に 0→1 人以上になった時刻。ローカルユーザーはアカウント作成日） */
	trackedSince?: DateString | null;
	location: string | null;
	notesCount: number;
	pinnedNoteIds: ID[];
	pinnedNotes: Note[];
	pinnedPage: Page | null;
	pinnedPageId: string | null;
	publicReactions: boolean;
	securityKeys: boolean;
	twoFactorEnabled: boolean;
	updatedAt: DateString | null;
	uri: string | null;
	url: string | null;
	badges?: UserBadge[];
};

export type UserGroup = TODO;

export type UserList = {
	id: ID;
	createdAt: DateString;
	name: string;
	userIds: User["id"][];
};

export type MeDetailed = UserDetailed & {
	/** マクドナルドの短縮名の設定（`makku` / `makudo` / `free:xxxxxx`、null は未設定） */
	mcShortName?: string | null;
	avatarId: DriveFile["id"];
	bannerId: DriveFile["id"];
	autoAcceptFollowed: boolean;
	alwaysMarkNsfw: boolean;
	carefulBot: boolean;
	emailNotificationTypes: string[];
	hasPendingReceivedFollowRequest: boolean;
	hasUnreadAnnouncement: boolean;
	hasUnreadAntenna: boolean;
	hasUnreadChannel: boolean;
	hasUnreadMentions: boolean;
	hasUnreadMessagingMessage: boolean;
	hasUnreadNotification: boolean;
	hasUnreadSpecifiedNotes: boolean;
	hideOnlineStatus: boolean;
	injectFeaturedNote: boolean;
	integrations: Record<string, any>;
	isDeleted: boolean;
	/** アカウント削除の予約の予定日時。予約していなければ null */
	accountDeletionScheduledAt: DateString | null;
	isExplorable: boolean;
	mutedWords: string[][];
	mutingNotificationTypes: string[];
	noCrawle: boolean;
	preventAiLearning: boolean;
	receiveAnnouncementEmail: boolean;
	receiveUnreadSummaryEmail: boolean;
	usePasswordLessLogin: boolean;
	/** 当日の警告ポップアップが必要なときのみ */
	needsModerationWarningPopup?: boolean;
	hideMutedAndBlockedUserReactions: boolean;
	/** ON のときのみ */
	showWarnedUsersInPublicTimeline?: boolean;
	showWarnedUsersInPublicTimelineEffective?: boolean;
	receiveReactionsFromNonFollowedWarnedUsers?: boolean;
	[other: string]: any;
};

export type DriveFile = {
	id: ID;
	createdAt: DateString;
	isSensitive: boolean;
	name: string;
	thumbnailUrl: string;
	url: string;
	originalUrl: string;
	type: string;
	size: number;
	md5: string;
	blurhash: string;
	comment: string | null;
	properties: Record<string, any>;
	/** 投稿への添付回数（削除確認などの表示用）。古いレスポンスでは未定義のことがある。 */
	usageCount?: number;
};

export type DriveFolder = TODO;

export type GalleryPost = TODO;

export type Note = {
	id: ID;
	createdAt: DateString;
	text: string | null;
	cw: string | null;
	user: User;
	userId: User["id"];
	reply?: Note;
	replyId: Note["id"];
	renote?: Note;
	renoteId: Note["id"];
	/** リノート先投稿者のインスタンス（API が返す場合）。 */
	renoteUserHost?: string | null;
	files: DriveFile[];
	fileIds: DriveFile["id"][];
	visibility: "public" | "home" | "followers" | "specified";
	visibleUserIds?: User["id"][];
	ccUserIdsCount?: number;
	localOnly?: boolean;
	/** セミパブリック（ローカルではホーム、リモートには公開）のときだけ true。それ以外は省略される */
	semiPublic?: boolean;
	myReaction?: string;
	reactions: Record<string, number>;
	renoteCount: number;
	repliesCount: number;
	poll?: {
		expiresAt: DateString | null;
		multiple: boolean;
		hideResults?: boolean;
		totalVotes?: number;
		choices: {
			isVoted: boolean;
			text: string;
			votes: number;
		}[];
	};
	/** 本文や CW に付いたカスタム絵文字。配列形式と Map 形式のどちらでも届く（{@link AttachedEmojis}） */
	emojis: AttachedEmojis;
	/** リアクションに使われたカスタム絵文字。配列形式と Map 形式のどちらでも届く（{@link AttachedEmojis}） */
	reactionEmojis?: AttachedEmojis;
	/**
	 * 表示者から隠すカスタム絵文字の名前（ブロック関係にあるモチーフ絵文字など）。
	 *
	 * @remarks
	 * Map 形式では絵文字ごとに印を付けられないため、名前だけを別に送る。ここにある絵文字は emojis / reactionEmojis から外してある。
	 * 隠すものが無いときは省略される。mkkey 独自の項目。
	 */
	hiddenEmojis?: string[];
	uri?: string;
	url?: string;
	isHidden?: boolean;
	/** 文頭でBot1件のみメンションしている投稿か。true のときのみ API レスポンスに含まれる。TLフィルタで Bot が関わる返信として扱う。 */
	isBotMention?: boolean;
	/** 警告ユーザがリアクション可能なときのみ true（省略＝当該文脈では不可／本人はノート投稿者 ID で別判定） */
	canWarnedViewerReact?: boolean;
};

export type NoteReaction = {
	id: ID;
	createdAt: DateString;
	user: UserLite;
	type: string;
};

export type Notification = {
	id: ID;
	createdAt: DateString;
	isRead: boolean;
} & (
	| {
			type: "reaction";
			reaction: string;
			user: User;
			userId: User["id"];
			note: Note;
	  }
	| {
			type: "reply";
			user: User;
			userId: User["id"];
			note: Note;
	  }
	| {
			type: "renote";
			user: User;
			userId: User["id"];
			note: Note;
	  }
	| {
			type: "quote";
			user: User;
			userId: User["id"];
			note: Note;
	  }
	| {
			type: "mention";
			user: User;
			userId: User["id"];
			note: Note;
	  }
	| {
			type: "pollVote";
			user: User;
			userId: User["id"];
			note: Note;
	  }
	| {
			type: "follow";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "followRequestAccepted";
			user: User;
			userId: User["id"];
			customBody?: string | null;
	  }
	| {
			type: "receiveFollowRequest";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "groupInvited";
			invitation: UserGroup;
			user: User;
			userId: User["id"];
	  }
	| {
			/**
			 * アンテナ新着。
			 *
			 * @remarks
			 * backend の pack は `unreadAntenna` を `note` という種別名で返す
			 * （repositories/notification.ts 参照）ため、API やストリーム上では
			 * 下の `"note"` の形で届く。この形は SW が表示用に寄せ直したときなどに使う。
			 */
			type: "unreadAntenna";
			antenna?: Antenna | null;
			user: User;
			userId: User["id"];
			note: Note;
			/** アンテナ名（backend では reaction 列に入れている） */
			reaction?: string;
	  }
	| {
			/** アンテナ新着が pack された実際の形。`reaction` にアンテナ名が入る */
			type: "note";
			user: User;
			userId: User["id"];
			note: Note;
			reaction?: string;
	  }
	| {
			/** 投票終了。通知者は居ないので user は付かない */
			type: "pollEnded";
			user?: User | null;
			userId: User["id"] | null;
			note: Note;
	  }
	| {
			type: "userWasUnfollowed";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "wasForciblyUnfollowed";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "followRequestRejected";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "wasBlocked";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "wasUnblocked";
			user: User;
			userId: User["id"];
	  }
	| {
			type: "followedAccountWasDeleted";
			user: User;
			userId: User["id"];
			/** 削除時点の表示名スナップショット（pack 時に user.name へ上書きされる） */
			customBody?: string | null;
	  }
	| {
			type: "app";
			header?: string | null;
			body: string;
			icon?: string | null;
			/** アイコン右下に表示するサブアイコン（絵文字または画像 URL） */
			subIcon?: string | null;
			/** プッシュ通知テスト用フラグ（SW / クライアント内部） */
			isPushTest?: boolean;
	  }
	| {
			type: "badge";
			/** バッジ名（例: もこきー熟練（1年）） */
			header?: string | null;
			/** バッジの説明文 */
			body: string;
			/** バッジのメインアイコン（絵文字。周年は数字絵文字） */
			icon?: string | null;
	  }
	| {
			type: "emojiRequest";
			/** 見出し（例: 絵文字の追加申請に修正のお願いがあります） */
			header?: string | null;
			body: string;
			/** 申請した絵文字の画像（申請者宛て） */
			icon?: string | null;
			/** 管理者宛てのときは申請者 */
			user?: User | null;
			/** どの申請か。url は押したときに開くページ */
			emojiRequest: {
				kind: "add" | "import" | "edit";
				id: string;
				role: "requester" | "reviewer";
				url: string;
			} | null;
	  }
);

export type MessagingMessage = {
	id: ID;
	createdAt: DateString;
	file: DriveFile | null;
	fileId: DriveFile["id"] | null;
	isRead: boolean;
	reads: User["id"][];
	text: string | null;
	user: User;
	userId: User["id"];
	recipient?: User | null;
	recipientId: User["id"] | null;
	group?: UserGroup | null;
	groupId: UserGroup["id"] | null;
};

/**
 * ノートやユーザーに付いて届くカスタム絵文字の一覧。
 *
 * @remarks
 * サーバーは Misskey と同じ Map 形式（名前→URL）で返す（2026-12-05 から）。
 * それより前のサーバーは配列形式（`hiddenForViewer` は表示者から隠す絵文字の印）で返していたので、型では両方を許している。
 * TODO: Map 形式のサーバーが本番に出てしばらく経ったら、配列形式を外す。
 *
 * @public
 */
export type AttachedEmojis =
	| {
			name: string;
			url: string;
			hiddenForViewer?: boolean;
	  }[]
	| Record<string, string>;

export type CustomEmoji = {
	id: string;
	name: string;
	url: string;
	category: string;
	aliases: string[];
	/** センシティブフラグ（ActivityPub では as:sensitive） */
	sensitive?: boolean;
	/** 表示名（Fedibird の alternateName）。空なら返らない */
	alternateName?: string | null;
	/** 読み（Fedibird の ruby）。検索にも使う。空なら返らない */
	ruby?: string | null;
};

export type LiteInstanceMetadata = {
	maintainerName: string | null;
	maintainerEmail: string | null;
	version: string;
	name: string | null;
	uri: string;
	description: string | null;
	tosUrl: string | null;
	disableRegistration: boolean;
	disableLocalTimeline: boolean;
	disableRecommendedTimeline: boolean;
	disableGlobalTimeline: boolean;
	driveCapacityPerLocalUserMb: number;
	driveCapacityPerRemoteUserMb: number;
	enableHcaptcha: boolean;
	hcaptchaSiteKey: string | null;
	enableRecaptcha: boolean;
	recaptchaSiteKey: string | null;
	swPublickey: string | null;
	maxNoteTextLength: number;
	enableEmail: boolean;
	enableTwitterIntegration: boolean;
	enableGithubIntegration: boolean;
	enableDiscordIntegration: boolean;
	enableGoogleIntegration: boolean;
	enableSwarmIntegration: boolean;
	enableServiceWorker: boolean;
	emojiUpdatedAt: DateString | null;
	emojis: CustomEmoji[];
	/**
	 * 外部メディアプロキシの一覧
	 *
	 * @remarks
	 * 画像がプロキシ経由で読めなかったとき、クライアントが別のプロキシへ切り替えるために使う。
	 * 古いサーバは返さないので省略可能にしている。
	 */
	mediaProxies?: string[];
	ads: {
		id: ID;
		ratio: number;
		place: string;
		url: string;
		imageUrl: string;
	}[];
};

export type DetailedInstanceMetadata = LiteInstanceMetadata & {
	features: Record<string, any>;
};

export type InstanceMetadata = LiteInstanceMetadata | DetailedInstanceMetadata;

export type ServerInfo = {
	machine: string;
	cpu: {
		model: string;
		cores: number;
	};
	mem: {
		total: number;
	};
	fs: {
		total: number;
		used: number;
	};
};

export type Stats = {
	notesCount: number;
	originalNotesCount: number;
	usersCount: number;
	originalUsersCount: number;
	instances: number;
	driveUsageLocal: number;
	driveUsageRemote: number;
};

export type Page = {
	id: ID;
	createdAt: DateString;
	updatedAt: DateString;
	userId: User["id"];
	user: User;
	content: Record<string, any>[];
	variables: Record<string, any>[];
	title: string;
	name: string;
	summary: string | null;
	alignCenter: boolean;
	font: string;
	script: string;
	eyeCatchingImageId: DriveFile["id"] | null;
	eyeCatchingImage: DriveFile | null;
	attachedFiles: any;
	likedCount: number;
	isLiked?: boolean;
};

export type PageEvent = {
	pageId: Page["id"];
	event: string;
	var: any;
	userId: User["id"];
	user: User;
};

export type Announcement = {
	id: ID;
	createdAt: DateString;
	updatedAt: DateString | null;
	text: string;
	title: string;
	imageUrl: string | null;
	isRead?: boolean;
};

export type Antenna = {
	id: ID;
	createdAt: DateString;
	name: string;
	keywords: string[][]; // TODO
	excludeKeywords: string[][]; // TODO
	src: "home" | "all" | "users" | "list" | "group" | "instances";
	userListId: ID | null; // TODO
	userGroupId: ID | null; // TODO
	users: string[]; // TODO
	instances: string[];
	caseSensitive: boolean;
	notify: boolean;
	withReplies: boolean;
	withFile: boolean;
	hasUnreadNote: boolean;
};

export type App = TODO;

export type AuthSession = {
	id: ID;
	app: App;
	token: string;
};

export type Ad = TODO;

export type Clip = TODO;

export type NoteFavorite = {
	id: ID;
	createdAt: DateString;
	noteId: Note["id"];
	note: Note;
};

/**
 * 受けたフォロー申請（`following/requests/list` の 1 件）。
 *
 * @remarks
 * - `follower` は許可するかを判断できるよう詳細版で返る。
 * - `createdAt` は申請された日時。
 *
 * @public
 */
export type FollowRequest = {
	id: ID;
	createdAt: DateString;
	follower: UserDetailed;
	followee: User;
};

export type Channel = {
	id: ID;
	// TODO
};

export type Following = {
	id: ID;
	createdAt: DateString;
	followerId: User["id"];
	followeeId: User["id"];
};

export type FollowingFolloweePopulated = Following & {
	followee: UserDetailed;
};

export type FollowingFollowerPopulated = Following & {
	follower: UserDetailed;
};

export type Blocking = {
	id: ID;
	createdAt: DateString;
	blockeeId: User["id"];
	blockee: UserDetailed;
};

export type Instance = {
	id: ID;
	caughtAt: DateString;
	host: string;
	usersCount: number;
	notesCount: number;
	followingCount: number;
	followersCount: number;
	driveUsage: number;
	driveFiles: number;
	latestRequestSentAt: DateString | null;
	latestStatus: number | null;
	latestRequestReceivedAt: DateString | null;
	lastCommunicatedAt: DateString;
	isNotResponding: boolean;
	isSuspended: boolean;
	/** 配信の停止状態（手動・閉鎖・不通による自動） */
	suspensionState:
		| "none"
		| "manuallySuspended"
		| "goneSuspended"
		| "autoSuspendedForNotResponding";
	/** 停止した日時 */
	suspendedAt: DateString | null;
	/** 不通になった時刻。通じていれば null */
	notRespondingSince: DateString | null;
	softwareName: string | null;
	softwareVersion: string | null;
	openRegistrations: boolean | null;
	name: string | null;
	description: string | null;
	maintainerName: string | null;
	maintainerEmail: string | null;
	iconUrl: string | null;
	faviconUrl: string | null;
	themeColor: string | null;
	infoUpdatedAt: DateString | null;
};

export type Signin = {
	id: ID;
	createdAt: DateString;
	ip: string;
	headers: Record<string, any>;
	success: boolean;
};

export type UserSorting =
	| "+follower"
	| "-follower"
	| "+createdAt"
	| "-createdAt"
	| "+updatedAt"
	| "-updatedAt";
export type OriginType = "combined" | "local" | "remote";
