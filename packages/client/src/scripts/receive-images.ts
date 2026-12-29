/**
 * @packageDocumentation
 *
 * 画像・動画・音声の受け取り（ファイル選択・ドロップ・貼り付け）とアップロード。
 *
 * @remarks
 * ページとギャラリーの編集画面で共用する。受け付ける種類は {@link MediaFilter} で変えられる。
 *
 * @internal
 */
import { ref } from "vue";
import type * as Misskey from "calckey-js";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { uploadFile } from "@/scripts/upload";
import { defaultStore } from "@/store";

type DriveFile = Misskey.entities.DriveFile;

/** 受け付けない種類のファイルを取り除く関数 */
export type MediaFilter = <T extends { type: string }>(files: T[]) => T[];

/**
 * アップロード中の処理の数
 *
 * @remarks
 * 完了前に保存するとファイルが抜けた状態になるため、0 になるまで保存を止める。
 */
export const pendingImageUploads = ref(0);

/**
 * 投稿に付けたときにプレビューが出る種類かどうか
 *
 * @remarks
 * NOTE: MIDI は音声の一種だが、ブラウザで再生できず投稿でもダウンロードのリンクになるため除く。
 */
function isPreviewableMedia(file: { type: string }): boolean {
	return /^(image|video|audio)\//.test(file.type) && file.type !== "audio/midi";
}

/** ドラッグ中のものが、画像などとして受け取れる可能性のあるファイルかどうか */
export function hasDraggedFile(ev: DragEvent): boolean {
	const types = Array.from(ev.dataTransfer?.types ?? []);
	return types.includes("Files") || types.includes(_DATA_TRANSFER_DRIVE_FILE_);
}

/** 画像・動画・音声以外を取り除く。どれも無ければ、その旨を表示する。 */
export function filterMedia<T extends { type: string }>(files: T[]): T[] {
	const media = files.filter(isPreviewableMedia);
	if (files.length > 0 && media.length === 0) {
		os.alert({ type: "error", text: i18n.ts._pages.mediaOnly });
	}
	return media;
}

/** 画像と動画以外を取り除く。どちらも無ければ、その旨を表示する。 */
export function filterVisualMedia<T extends { type: string }>(
	files: T[],
): T[] {
	const media = files.filter((file) => /^(image|video)\//.test(file.type));
	if (files.length > 0 && media.length === 0) {
		os.alert({ type: "error", text: i18n.ts._gallery.mediaOnly });
	}
	return media;
}

/**
 * 画像・動画・音声を順番にアップロードする
 *
 * @remarks
 * NOTE: 圧縮確認やファイル名入力のダイアログが重ならず、選んだ順番も保たれるよう、
 * 並列ではなく 1 件ずつ送る。失敗の表示は uploadFile 側が行うので、
 * ここでは失敗した分を飛ばして残りを続ける。
 *
 * @param filter - 受け付ける種類の判定（既定は画像・動画・音声）
 * @returns アップロードできたファイル
 */
export async function uploadImages(
	files: File[],
	filter: MediaFilter = filterMedia,
): Promise<DriveFile[]> {
	const images = filter(files);
	const uploaded: DriveFile[] = [];

	pendingImageUploads.value++;
	try {
		for (const image of images) {
			try {
				uploaded.push(
					await uploadFile(image, defaultStore.state.uploadFolder),
				);
			} catch (err) {
				console.error("Failed to upload image", err);
			}
		}
	} finally {
		pendingImageUploads.value--;
	}

	return uploaded;
}

/**
 * ドロップされたファイルを受け取る。端末のファイルならアップロードする。
 *
 * @param filter - 受け付ける種類の判定（既定は画像・動画・音声）
 * @returns ドライブ上のファイル
 */
export async function receiveDroppedImages(
	ev: DragEvent,
	filter: MediaFilter = filterMedia,
): Promise<DriveFile[]> {
	// NB: dataTransfer はイベント処理が終わると読めなくなるため、await より前に取り出す
	const files = Array.from(ev.dataTransfer?.files ?? []);
	const driveFile = ev.dataTransfer?.getData(_DATA_TRANSFER_DRIVE_FILE_);

	if (files.length > 0) return uploadImages(files, filter);
	if (driveFile) return filter([JSON.parse(driveFile) as DriveFile]);
	return [];
}

/**
 * 貼り付けられた画像・動画・音声を取り出す
 *
 * @remarks
 * 表計算ソフトなどは文字と画像の両方をクリップボードに入れる。
 * その場合は文字を貼り付けたい場面なので、ファイルは無いものとして扱う。
 */
export function getPastedImages(ev: ClipboardEvent): File[] {
	if (ev.clipboardData?.getData("text/plain")) return [];
	return Array.from(ev.clipboardData?.files ?? []).filter(
		isPreviewableMedia,
	);
}
