/**
 * 絵文字カテゴリのアイキャッチ画像をドライブから消したとき、カテゴリの登録ごと消えないようにする。
 *
 * - `emoji_custom_category.eyeCatchingImageId` の外部キーが ON DELETE CASCADE だったため、
 *   画像を消すとカテゴリの行も消えていた。ON DELETE SET NULL に変え、アイキャッチ画像だけを外す。
 *   ページで同じ問題を直した 1795890000000 と同じ形。
 * - 外部キーの動作は後から変えられないので、同じ名前で作り直す。
 *   1 つの文にまとめて、途中で止まっても外部キーが無い状態を残さないようにする。
 * - NB: すでに消えたカテゴリは復元できない。
 * - down では ON DELETE CASCADE に戻す（画像を消すとカテゴリごと消える動作に戻る）。
 */
export class EmojiCategoryEyeCatchingImageSetNull1795900000000 {
	name = "EmojiCategoryEyeCatchingImageSetNull1795900000000";

	async up(queryRunner) {
		await queryRunner.query(
			`ALTER TABLE "emoji_custom_category" DROP CONSTRAINT "FK_be677030aec760263e56bf02538", ADD CONSTRAINT "FK_be677030aec760263e56bf02538" FOREIGN KEY ("eyeCatchingImageId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
		);
	}

	async down(queryRunner) {
		await queryRunner.query(
			`ALTER TABLE "emoji_custom_category" DROP CONSTRAINT "FK_be677030aec760263e56bf02538", ADD CONSTRAINT "FK_be677030aec760263e56bf02538" FOREIGN KEY ("eyeCatchingImageId") REFERENCES "drive_file"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
		);
	}
}
