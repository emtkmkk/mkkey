/**
 * 承認制のアカウント登録のための列と表を足す（plans/signup-approval-plan.md の手順 1）。
 *
 * - `meta.registrationMode`: 登録方式（open / approval / inviteOnly）。今の `disableRegistration` が
 *   true なら inviteOnly、false なら open にして、今の動きを変えない。
 * - `meta.signupConfirmItems`: 登録前に確認してもらう項目（文と、あればリンク先）の一覧。
 * - `user_pending` に登録申請の列を足す。既存の行（承認制でない確認待ち）は `status` が null のまま。
 * - `signup_request_message`: 運営と申請者とのやりとり。申請が消えたら一緒に消える。
 * - `signup_rejection`: 却下したメールアドレス（SHA-256）と、再申請を受け付けない期限。
 * - down では足したものを消す。審査中の申請は、承認制でない確認待ちとして残ってしまわないよう先に消す。
 */
export class SignupApproval1795880000000 {
	name = "SignupApproval1795880000000";

	async up(queryRunner) {
		// #region meta
		await queryRunner.query(
			`ALTER TABLE "meta" ADD "registrationMode" character varying(16) NOT NULL DEFAULT 'open'`,
		);
		await queryRunner.query(
			`UPDATE "meta" SET "registrationMode" = 'inviteOnly' WHERE "disableRegistration" = true`,
		);
		await queryRunner.query(
			`ALTER TABLE "meta" ADD "signupConfirmItems" jsonb NOT NULL DEFAULT '[]'`,
		);
		// #endregion

		// #region user_pending
		await queryRunner.query(
			`ALTER TABLE "user_pending" ADD "status" character varying(16)`,
		);
		await queryRunner.query(
			`ALTER TABLE "user_pending" ADD "selfIntroduction" character varying(2048)`,
		);
		await queryRunner.query(
			`ALTER TABLE "user_pending" ADD "message" character varying(2048)`,
		);
		await queryRunner.query(
			`ALTER TABLE "user_pending" ADD "ip" character varying(128)`,
		);
		await queryRunner.query(
			`ALTER TABLE "user_pending" ADD "accessKey" character varying(64)`,
		);
		await queryRunner.query(
			`ALTER TABLE "user_pending" ADD "submittedAt" TIMESTAMP WITH TIME ZONE`,
		);
		await queryRunner.query(
			`CREATE INDEX "IDX_user_pending_status" ON "user_pending" ("status")`,
		);
		await queryRunner.query(
			`CREATE UNIQUE INDEX "IDX_user_pending_accessKey" ON "user_pending" ("accessKey") WHERE "accessKey" IS NOT NULL`,
		);
		// #endregion

		// #region signup_request_message
		await queryRunner.query(`
			CREATE TABLE "signup_request_message" (
				"id" character varying(32) NOT NULL,
				"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				"userPendingId" character varying(32) NOT NULL,
				"sender" character varying(16) NOT NULL,
				"moderatorId" character varying(32),
				"text" character varying(4096) NOT NULL,
				CONSTRAINT "PK_signup_request_message_id" PRIMARY KEY ("id"),
				CONSTRAINT "FK_signup_request_message_userPendingId" FOREIGN KEY ("userPendingId")
					REFERENCES "user_pending"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
				CONSTRAINT "FK_signup_request_message_moderatorId" FOREIGN KEY ("moderatorId")
					REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION
			)
		`);
		await queryRunner.query(
			`CREATE INDEX "IDX_signup_request_message_userPendingId" ON "signup_request_message" ("userPendingId")`,
		);
		// #endregion

		// #region signup_rejection
		await queryRunner.query(`
			CREATE TABLE "signup_rejection" (
				"id" character varying(32) NOT NULL,
				"createdAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				"emailHash" character varying(64) NOT NULL,
				"expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
				CONSTRAINT "PK_signup_rejection_id" PRIMARY KEY ("id")
			)
		`);
		await queryRunner.query(
			`CREATE INDEX "IDX_signup_rejection_emailHash" ON "signup_rejection" ("emailHash")`,
		);
		await queryRunner.query(
			`CREATE INDEX "IDX_signup_rejection_expiresAt" ON "signup_rejection" ("expiresAt")`,
		);
		// #endregion
	}

	async down(queryRunner) {
		await queryRunner.query(`DROP TABLE IF EXISTS "signup_rejection"`);
		await queryRunner.query(`DROP TABLE IF EXISTS "signup_request_message"`);

		// 列を消すと承認制でない確認待ちと見分けがつかなくなるので、登録申請の行は先に消す
		await queryRunner.query(
			`DELETE FROM "user_pending" WHERE "status" IS NOT NULL`,
		);
		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_pending_accessKey"`);
		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_pending_status"`);
		await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "submittedAt"`);
		await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "accessKey"`);
		await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "ip"`);
		await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "message"`);
		await queryRunner.query(
			`ALTER TABLE "user_pending" DROP COLUMN "selfIntroduction"`,
		);
		await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "status"`);

		// approval は inviteOnly 相当（disableRegistration は true のまま）なので、そのまま列を消してよい
		await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "signupConfirmItems"`);
		await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "registrationMode"`);
	}
}
