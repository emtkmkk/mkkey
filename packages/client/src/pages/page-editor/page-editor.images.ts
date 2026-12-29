/**
 * @packageDocumentation
 *
 * ページ編集画面で、使っている画像・動画・音声を共有するための定義。
 *
 * @see {@link @/scripts/receive-images} 画像などの受け取りとアップロード
 * @internal
 */
import type { InjectionKey } from "vue";
import type * as Misskey from "calckey-js";

type DriveFile = Misskey.entities.DriveFile;

/**
 * ページで使っているファイルの一覧（ファイル ID → ドライブのファイル）
 *
 * @remarks
 * 編集画面が provide する。メディアブロックの表示とプレビューの両方で使い、
 * 同じファイルを何度も問い合わせないようにする。
 */
export const pageFilesKey: InjectionKey<Map<string, DriveFile>> =
	Symbol("pageFiles");
