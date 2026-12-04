/**
 * @packageDocumentation
 *
 * メール確認待ちの登録と、承認制の登録申請（`user_pending`）のエンティティ定義。
 *
 * @remarks
 * - 1 行が 1 人分。ID・パスワード（ハッシュ）・メールを持ち、確認や承認が済んだら行を消してアカウントを作る。
 * - `status` が null の行は、承認制でない「メール必須の登録」の確認待ち（従来の使い方）。
 * - `status` が入っている行は、承認制の登録申請。
 *   - `emailUnverified`: 確認メールのリンクがまだ開かれていない。ID は押さえない。7 日で消す
 *   - `pending`: 審査待ち。ID を押さえる
 *   - `awaitingReply`: 運営からのメッセージに対する申請者の返信待ち。ID を押さえる
 * - 承認・却下・取り下げでは行ごと消すので、その状態は持たない。
 *
 * @see {@link services/signup-request} 申請の状態の移り変わり
 * @internal
 */
import { PrimaryColumn, Entity, Index, Column } from "typeorm";
import { id } from "../id.js";

/**
 * 登録申請の状態。null は承認制でない確認待ち。
 *
 * @remarks
 * 値を足すときは、ID の予約（`isUsernameReservedBySignupRequest`）でどう扱うかも決める。
 *
 * @internal
 */
export type SignupRequestStatus = "emailUnverified" | "pending" | "awaitingReply";

@Entity()
export class UserPending {
	@PrimaryColumn(id())
	public id: string;

	/** フォームが送られた日時 */
	@Column("timestamp with time zone")
	public createdAt: Date;

	/** 確認メールのリンクに入れる鍵 */
	@Index({ unique: true })
	@Column("varchar", {
		length: 128,
	})
	public code: string;

	/** 希望 ID（大文字小文字は入力どおり） */
	@Column("varchar", {
		length: 128,
	})
	public username: string;

	/** メールアドレス（小文字・trim 済み） */
	@Column("varchar", {
		length: 128,
	})
	public email: string;

	/** パスワードのハッシュ */
	@Column("varchar", {
		length: 128,
	})
	public password: string;

	/** 招待した人（招待コードで来たとき） */
	@Column("varchar", {
		length: 10,
		nullable: true,
	})
	public inviteUserId: string;

	// #region 登録申請（承認制）でだけ使う列

	/** 申請の状態。null は承認制でない確認待ち */
	@Index()
	@Column("varchar", {
		length: 16,
		nullable: true,
	})
	public status: SignupRequestStatus | null;

	/** 自分を示す情報（ほかの SNS のアカウントなど。自由記述） */
	@Column("varchar", {
		length: 2048,
		nullable: true,
	})
	public selfIntroduction: string | null;

	/** 運営へのメッセージ（登録したい理由など） */
	@Column("varchar", {
		length: 2048,
		nullable: true,
	})
	public message: string | null;

	/** フォームを送ったときの IP アドレス（審査画面に出す） */
	@Column("varchar", {
		length: 128,
		nullable: true,
	})
	public ip: string | null;

	/**
	 * 状況確認ページの鍵。メールのリンクに入れて、申請者本人と確かめる。
	 *
	 * @remarks
	 * メール確認が済んで審査待ちになったときに作る。確認メールの `code` とは別にして、
	 * 確認メールが漏れても状況確認ページは開けないようにする。
	 */
	@Index({ unique: true, where: `"accessKey" IS NOT NULL` })
	@Column("varchar", {
		length: 64,
		nullable: true,
	})
	public accessKey: string | null;

	/** メール確認が済んで、申請が送られた日時 */
	@Column("timestamp with time zone", {
		nullable: true,
	})
	public submittedAt: Date | null;

	// #endregion
}
