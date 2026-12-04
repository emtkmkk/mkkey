/**
 * @packageDocumentation
 *
 * 登録申請についての、運営と申請者とのやりとり（`signup_request_message`）のエンティティ定義。
 *
 * @remarks
 * - 運営が「追加情報のお願い」で送ったメッセージと、申請者の返信を 1 件 1 行で持つ。
 * - 申請（`user_pending`）が消えたら一緒に消える（ON DELETE CASCADE）。承認・却下のあとには残さない。
 *
 * @see {@link services/signup-request} 送信と返信
 * @internal
 */
import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import { id } from "../id.js";
import { User } from "./user.js";
import { UserPending } from "./user-pending.js";

@Entity()
export class SignupRequestMessage {
	@PrimaryColumn(id())
	public id: string;

	@Column("timestamp with time zone")
	public createdAt: Date;

	/** どの申請へのやりとりか */
	@Index()
	@Column(id())
	public userPendingId: UserPending["id"];

	@ManyToOne(() => UserPending, {
		onDelete: "CASCADE",
	})
	@JoinColumn()
	public userPending: UserPending | null;

	/** 送った側。moderator（運営）か applicant（申請者） */
	@Column("varchar", {
		length: 16,
	})
	public sender: "moderator" | "applicant";

	/** 運営が送ったとき、送った管理者・モデレーター。アカウントが消えたら空になる */
	@Column({
		...id(),
		nullable: true,
	})
	public moderatorId: User["id"] | null;

	@ManyToOne(() => User, {
		onDelete: "SET NULL",
	})
	@JoinColumn()
	public moderator: User | null;

	/** 本文 */
	@Column("varchar", {
		length: 4096,
	})
	public text: string;
}
