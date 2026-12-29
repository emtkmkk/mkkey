/**
 * @packageDocumentation
 *
 * 画像や動画を、押すまで隠しておくかどうかの判定。
 *
 * @remarks
 * 投稿・ギャラリー・ページで扱いがずれないよう、判定をここにまとめている。
 *
 * @internal
 */
import type * as misskey from "calckey-js";
import { defaultStore } from "@/store";

/**
 * 見る人の設定に従って、最初は隠しておくべきファイルかどうかを返す
 *
 * @remarks
 * - 「常に隠す」設定かデータセーバー中は、センシティブでなくても隠す
 * - センシティブなファイルは「隠さない」設定のときだけ、そのまま表示する
 *
 * @param file - 表示するファイル
 * @returns 隠しておくなら true
 * @internal
 */
export function shouldHideMedia(file: misskey.entities.DriveFile): boolean {
	if (
		defaultStore.state.nsfw === "force" ||
		defaultStore.state.enableDataSaverMode
	) {
		return true;
	}
	return file.isSensitive && defaultStore.state.nsfw !== "ignore";
}
