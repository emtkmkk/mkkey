/**
 * 「未ログインの人にコンテンツの一覧を見せない」設定の列を足す。
 *
 * - `user.requireSigninToViewContents`: 初期値は false（今までどおり見える）。
 * - 部分インデックス: 一覧の取得時に「設定を ON にしている人」を引くため。ON の人だけを載せるので小さい。
 */
export class RequireSigninToViewContents1795910000000 {
	name = "RequireSigninToViewContents1795910000000";

	async up(queryRunner) {
		await queryRunner.query(
			`ALTER TABLE "user" ADD "requireSigninToViewContents" boolean NOT NULL DEFAULT false`,
		);
		await queryRunner.query(
			`CREATE INDEX "IDX_user_requireSigninToViewContents" ON "user" ("id") WHERE "requireSigninToViewContents" = true`,
		);
	}

	async down(queryRunner) {
		await queryRunner.query(
			`DROP INDEX "public"."IDX_user_requireSigninToViewContents"`,
		);
		await queryRunner.query(
			`ALTER TABLE "user" DROP COLUMN "requireSigninToViewContents"`,
		);
	}
}
