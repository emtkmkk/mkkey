/**
 * @packageDocumentation
 *
 * 登録申請を却下したメールアドレスの記録（`signup_rejection`）のエンティティ定義。
 *
 * @remarks
 * - 却下したメールアドレスで、一定期間（30 日）再申請させないために使う。
 * - メールアドレスそのものは残さず、正規化したものの SHA-256 だけを持つ（申請は消したので、
 *   アドレスを読める形で残す理由がないため）。
 * - `expiresAt` を過ぎた行は、定期ジョブ（clean）が消す。
 *
 * @see {@link services/signup-request} 却下と再申請の判定
 * @internal
 */
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import { id } from "../id.js";

@Entity()
export class SignupRejection {
	@PrimaryColumn(id())
	public id: string;

	/** 却下した日時 */
	@Column("timestamp with time zone")
	public createdAt: Date;

	/** 正規化したメールアドレスの SHA-256（16 進数） */
	@Index()
	@Column("varchar", {
		length: 64,
	})
	public emailHash: string;

	/** この日時までは再申請を受け付けない */
	@Index()
	@Column("timestamp with time zone")
	public expiresAt: Date;
}
