/**
 * @packageDocumentation
 *
 * ページ編集画面の書きかけを、この端末に保存・読み出しする処理。
 *
 * @remarks
 * 本文が長くなっても容量で失敗しにくいよう、localStorage ではなく IndexedDB に置く。
 * サーバーには送らないため、別の端末には引き継がれない。
 *
 * @internal
 */
import { $i } from "@/account";
import { del, get, set } from "@/scripts/idb-proxy";

/** 書きかけのページ */
export type PageDraft = {
	/** 書きかけを保存した日時（ISO 8601） */
	savedAt: string;
	/** 編集のもとにしたページの更新日時。新規作成なら null */
	basePageUpdatedAt: string | null;
	/** 変数・スクリプトの機能を表示していたか */
	advanced: boolean;
	/** ページの内容（保存 API に渡すものと同じ形）を JSON にしたもの */
	json: string;
};

/** 書きかけの置き場所。アカウントとページごとに 1 件だけ持つ。 */
function draftKey(pageId: string | null): string {
	return `pageDraft:${$i?.id}:${pageId ?? "new"}`;
}

/** 書きかけを読み出す。無い場合や読めない場合は null */
export async function loadPageDraft(
	pageId: string | null,
): Promise<PageDraft | null> {
	try {
		return (await get(draftKey(pageId))) ?? null;
	} catch (err) {
		// 書きかけが読めなくても、ページの編集自体は続けられるようにする
		console.error("Failed to load page draft", err);
		return null;
	}
}

/** 書きかけを保存する。失敗した場合は例外を投げる。 */
export async function savePageDraft(
	pageId: string | null,
	draft: PageDraft,
): Promise<void> {
	await set(draftKey(pageId), draft);
}

/** 書きかけを削除する */
export async function removePageDraft(pageId: string | null): Promise<void> {
	try {
		await del(draftKey(pageId));
	} catch (err) {
		console.error("Failed to remove page draft", err);
	}
}
