/**
 * @packageDocumentation
 *
 * ページ編集画面での画像の受け取り（ファイル選択・ドロップ・貼り付け）とアップロード。
 *
 * @internal
 */
import { ref } from "vue";
import type { InjectionKey } from "vue";
import type * as Misskey from "calckey-js";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { uploadFile } from "@/scripts/upload";
import { defaultStore } from "@/store";

type DriveFile = Misskey.entities.DriveFile;

/**
 * ページで使っている画像の一覧（ファイル ID → ドライブのファイル）
 *
 * @remarks
 * 編集画面が provide する。画像ブロックの表示とプレビューの両方で使い、
 * 同じファイルを何度も問い合わせないようにする。
 */
export const pageFilesKey: InjectionKey<Map<string, DriveFile>> =
	Symbol("pageFiles");

/**
 * アップロード中の処理の数
 *
 * @remarks
 * 完了前に保存すると画像が抜けたページになるため、0 になるまで保存を止める。
 */
export const pendingImageUploads = ref(0);

/** ドラッグ中のものが、画像として受け取れる可能性のあるファイルかどうか */
export function hasDraggedFile(ev: DragEvent): boolean {
	const types = Array.from(ev.dataTransfer?.types ?? []);
	return types.includes("Files") || types.includes(_DATA_TRANSFER_DRIVE_FILE_);
}

/** 画像以外を取り除く。画像が 1 つも無ければ、その旨を表示する。 */
export function filterImages<T extends { type: string }>(files: T[]): T[] {
	const images = files.filter((file) => file.type.startsWith("image/"));
	if (files.length > 0 && images.length === 0) {
		os.alert({ type: "error", text: i18n.ts._pages.imageOnly });
	}
	return images;
}

/**
 * 画像を順番にアップロードする
 *
 * @remarks
 * NOTE: 圧縮確認やファイル名入力のダイアログが重ならず、選んだ順番も保たれるよう、
 * 並列ではなく 1 件ずつ送る。失敗の表示は uploadFile 側が行うので、
 * ここでは失敗した分を飛ばして残りを続ける。
 *
 * @returns アップロードできた画像
 */
export async function uploadImages(files: File[]): Promise<DriveFile[]> {
	const images = filterImages(files);
	const uploaded: DriveFile[] = [];

	pendingImageUploads.value++;
	try {
		for (const image of images) {
			try {
				uploaded.push(
					await uploadFile(image, defaultStore.state.uploadFolder),
				);
			} catch (err) {
				console.error("Failed to upload page image", err);
			}
		}
	} finally {
		pendingImageUploads.value--;
	}

	return uploaded;
}

/**
 * ドロップされた画像を受け取る。端末のファイルならアップロードする。
 *
 * @returns ドライブ上の画像
 */
export async function receiveDroppedImages(
	ev: DragEvent,
): Promise<DriveFile[]> {
	// NB: dataTransfer はイベント処理が終わると読めなくなるため、await より前に取り出す
	const files = Array.from(ev.dataTransfer?.files ?? []);
	const driveFile = ev.dataTransfer?.getData(_DATA_TRANSFER_DRIVE_FILE_);

	if (files.length > 0) return uploadImages(files);
	if (driveFile) return filterImages([JSON.parse(driveFile) as DriveFile]);
	return [];
}

/**
 * 貼り付けられた画像を取り出す
 *
 * @remarks
 * 表計算ソフトなどは文字と画像の両方をクリップボードに入れる。
 * その場合は文字を貼り付けたい場面なので、画像は無いものとして扱う。
 */
export function getPastedImages(ev: ClipboardEvent): File[] {
	if (ev.clipboardData?.getData("text/plain")) return [];
	return Array.from(ev.clipboardData?.files ?? []).filter((file) =>
		file.type.startsWith("image/"),
	);
}
