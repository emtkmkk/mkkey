/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の API（`i/year-review`）の応答の型。
 *
 * @remarks
 * NB: サーバー側の `services/year-review.ts` と `endpoints/i/year-review.ts` に合わせること。
 *
 * @public
 */

/** リアクションの種類ごとの件数 @public */
export type ReactionCount = { reaction: string; count: number };

/** 1 年分の集計結果 @public */
export type YearReview = {
	year: number;
	/** 集計した日時（ISO 8601） */
	aggregatedAt: string;
	notesCount: number;
	repliesCount: number;
	renotesCount: number;
	filesCount: number;
	activeDays: number;
	/** 1 月から 12 月の投稿数 */
	monthly: number[];
	/** 0 時台から 23 時台（日本時間）の投稿数 */
	hourly: number[];
	busiestDay: { date: string; count: number } | null;
	topNote: any | null;
	/** その年の最初の投稿 */
	firstNote: any | null;
	/** いちばん多く送ったリアクションを付けた投稿の例 */
	exampleNote: any | null;
	sentReactionsCount: number;
	sentReactions: ReactionCount[];
	receivedReactionsCount: number;
	receivedReactions: ReactionCount[];
	/** よく関わったユーザー。件数は送った分と受け取った分の合計 */
	users: { user: any; replies: number; reactions: number }[];
	serverNotesCount: number;
	reactionEmojis: Record<string, string>;
};

/** `i/year-review` の応答 @public */
export type YearReviewResponse = {
	year: number;
	/** 新しく作ったり、集計し直したりできる期間なら true */
	canCreate: boolean;
	/** 集計が待機中か実行中なら true */
	processing: boolean;
	/** 保存済みの結果。まだ集計していなければ null */
	review: YearReview | null;
};
