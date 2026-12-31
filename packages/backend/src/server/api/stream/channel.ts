/**
 * @packageDocumentation
 *
 * ストリームのチャンネル基底クラス。各チャンネルは購読・メッセージ配送の単位。
 *
 * @remarks
 * - **役割**: main / homeTimeline / drive 等の各チャンネルが継承する抽象クラス。chName・init・購読処理を定義する。
 * - サブクラスは stream/channels にあり、index で一覧 export される。
 *
 * @see {@link stream/channels/index} チャンネル一覧
 * @internal
 */
import type Connection from ".";
import type { Note } from "@/models/entities/note.js";
import { Notes } from "@/models/index.js";
import type { Packed } from "@/misc/schema.js";
import { IdentifiableError } from "@/misc/identifiable-error.js";

/**
 * ストリームチャンネル
 */
export default abstract class Channel {
	protected connection: Connection;
	public id: string;
	public abstract readonly chName: string;
	public static readonly shouldShare: boolean;
	public static readonly requireCredential: boolean;

	protected get user() {
		return this.connection.user;
	}

	protected get userProfile() {
		return this.connection.userProfile;
	}

	protected get following() {
		return this.connection.following;
	}

	protected get muting() {
		return this.connection.muting;
	}

	protected get noteMuting() {
		return this.connection.noteMuting;
	}

	protected get renoteMuting() {
		return this.connection.renoteMuting;
	}

	protected get notificationMuting() {
		return this.connection.notificationMuting;
	}

	protected get messageMuting() {
		return this.connection.messageMuting;
	}

	protected get blocking() {
		return this.connection.blocking;
	}

	protected get followingChannels() {
		return this.connection.followingChannels;
	}

	protected get subscriber() {
		return this.connection.subscriber;
	}

	constructor(id: string, connection: Connection) {
		this.id = id;
		this.connection = connection;
	}

	public send(typeOrPayload: any, payload?: any) {
		const type = payload === undefined ? typeOrPayload.type : typeOrPayload;
		const body = payload === undefined ? typeOrPayload.body : payload;

		this.connection.sendMessageToWs("channel", {
			id: this.id,
			type: type,
			body: body,
		});
	}

	/**
	 * 公開TL系で「警告ユーザのノート」を配送しないか判定する。
	 *
	 * @remarks
	 * REST の `applyPublicTimelineWarnedUserFilter` と同じ条件をストリーム側で再現する。
	 * 未ログインは常に除外側（閲覧設定 OFF 相当）。
	 *
	 * @param note - パック済みノート
	 * @param options.socialFollowingException - true のときフォロー済み投稿者は警告でも通す
	 */
	protected isWarnedUserNoteHidden(
		note: Packed<"Note">,
		options: { socialFollowingException: boolean },
	): boolean {
		if (note.user.isModerationWarning !== true) return false;
		if (this.userProfile?.showWarnedUsersInPublicTimeline === true) return false;
		if (
			options.socialFollowingException &&
			this.user != null &&
			this.following.has(note.userId)
		)
			return false;
		return true;
	}

	/**
	 * 未ログインの接続に、投稿者の設定（`requireSigninToViewContents`）で流さないノートか判定する。
	 *
	 * @remarks
	 * REST の `generateSigninRequiredNoteQuery` と同じ条件（RT しただけの投稿も含む）をストリーム側で再現する。
	 *
	 * @param note - パック済みノート
	 * @returns 流さないなら true
	 */
	protected isHiddenFromGuest(note: Packed<"Note">): boolean {
		if (this.user != null) return false;
		if (note.user.requireSigninToViewContents === true) return true;
		const isPureRenote =
			note.renote != null &&
			note.text == null &&
			!note.fileIds?.length &&
			note.poll == null;
		return (
			isPureRenote && note.renote?.user.requireSigninToViewContents === true
		);
	}

	/**
	 * notesStream の生ノートを受け取り、パックしてから callback に渡すハンドラを作る。
	 *
	 * @remarks
	 * - 各チャンネルは `this.onNote = this.withPackedNote(this.onPackedNote.bind(this))` のように、
	 *   購読用ハンドラ（生 Note を受ける）とパック後の処理（Packed を受ける）を分けて使う。
	 * - 戻り値の引数型は購読イベント `notesStream` の payload（{@link Note}）に合わせている。
	 *   以前は `(Note) => void` と書かれており「Note という名前の any 引数」と解釈されていた。
	 *
	 * @param callback - パック済みノートを受け取る処理
	 * @returns notesStream に登録できる購読ハンドラ
	 * @internal
	 */
	protected withPackedNote(
		callback: (note: Packed<"Note">) => void,
	): (note: Note) => Promise<void> {
		return async (note: Note) => {
			try {
				// 以前 JSON.stringify されたため、オブジェクトだったフィールドは
				// 文字列になっているので復元するかオブジェクトから除去する
				note.createdAt = new Date(note.createdAt);
				// リレーション先は文字列化されていて使えないので取り除く。
				// 従来どおり undefined を入れる（null にすると挙動が変わり得る）ため、
				// 該当プロパティだけを省略可能として扱う型で参照する
				const relations: Partial<
					Pick<Note, "reply" | "renote" | "user" | "channel">
				> = note;
				relations.reply = undefined;
				relations.renote = undefined;
				relations.user = undefined;
				relations.channel = undefined;

				const packed = await Notes.pack(note, this.user, { detail: true });

				// スキップ: ユーザーに非表示のノート
				if (packed.invisible) return;
				// スキップ: 未ログインの人に一覧を見せない設定のユーザーのノート
				if (this.isHiddenFromGuest(packed)) return;

				callback(packed);
			} catch (err) {
				if (
					err instanceof IdentifiableError &&
					err.id === "9725d0ce-ba28-4dde-95a7-2cbb2c15de24"
				) {
					// スキップ: ユーザーに非表示のノート
					return;
				} else {
					throw err;
				}
			}
		};
	}

	public abstract init(params: any): void;
	public dispose?(): void;
	public onMessage?(type: string, body: any): void;
}
