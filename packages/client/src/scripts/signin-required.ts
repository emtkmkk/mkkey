/**
 * @packageDocumentation
 *
 * 「未ログインの人にコンテンツの一覧を見せない」設定の、画面側の判定。
 *
 * @remarks
 * 実際に止めているのはサーバー（`server/api/common/signin-required.ts`）。
 * ここは、空の一覧や押しても何も出ないボタンを見せないためだけに使う。
 *
 * @public
 */
import type * as misskey from "calckey-js";
import { $i } from "@/account";
import { canUseSemiPublic } from "@/scripts/semi-public";

/**
 * 未ログインのため、このユーザーのコンテンツの一覧が見られないか
 *
 * @param user - コンテンツの持ち主
 * @returns 見られないなら true（ログイン中は常に false）
 * @public
 */
export function isContentsHiddenFromGuest(
	user: Pick<misskey.entities.UserLite, "requireSigninToViewContents">,
): boolean {
	return $i == null && user.requireSigninToViewContents === true;
}

/**
 * ログイン中のユーザーが、この設定を ON にできるか
 *
 * @remarks
 * セミパブリックと同じ条件で開放する。サーバー側の `misc/semi-public.ts` の
 * `canRequireSigninToViewContents` と同じ条件にしておくこと（ずれると保存時に 403 になる）。
 *
 * @returns ON にできるなら true
 * @public
 */
export function canRequireSigninToViewContents(): boolean {
	return canUseSemiPublic();
}
