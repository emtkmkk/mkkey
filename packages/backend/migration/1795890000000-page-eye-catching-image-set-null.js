/**
 * ページのアイキャッチ画像をドライブから消したとき、ページごと消えないようにする。
 *
 * - `page.eyeCatchingImageId` の外部キーが ON DELETE CASCADE だったため、画像を消すとページの行も消えていた。
 *   ON DELETE SET NULL に変え、ページは残してアイキャッチ画像だけを外す。
 * - 外部キーの動作は後から変えられないので、同じ名前で作り直す。
 *   1 つの文にまとめて、途中で止まっても外部キーが無い状態を残さないようにする。
 * - NB: すでに消えたページは復元できない。
 * - down では ON DELETE CASCADE に戻す（画像を消すとページごと消える動作に戻る）。
 */
export class PageEyeCatchingImageSetNull1795890000000 {
	name = "PageEyeCatchingImageSetNull1795890000000";

	async up(queryRunner) {
		await queryRunner.query(
			`ALTER TABLE "page" DROP CONSTRAINT "FK_a9ca79ad939bf06066b81c9d3aa", ADD CONSTRAINT "FK_a9ca79ad939bf06066b81c9d3aa" FOREIGN KEY ("eyeCatchingImageId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
		);
	}

	async down(queryRunner) {
		await queryRunner.query(
			`ALTER TABLE "page" DROP CONSTRAINT "FK_a9ca79ad939bf06066b81c9d3aa", ADD CONSTRAINT "FK_a9ca79ad939bf06066b81c9d3aa" FOREIGN KEY ("eyeCatchingImageId") REFERENCES "drive_file"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
		);
	}
}
