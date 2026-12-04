/**
 * @packageDocumentation
 *
 * トップページなどの「新規登録」ボタンの文言を決める。
 *
 * @remarks
 * 承認制のサーバーでは、ボタンから始まるのは登録申請なので「登録申請」と出す（D2）。
 * サーバー情報は起動時に読んだもの（`@/instance`）を使う。
 *
 * @internal
 */
import { i18n } from "@/i18n";
import { instance } from "@/instance";

/**
 * 「新規登録」ボタンの文言。
 *
 * @returns 承認制なら「登録申請」、それ以外は「新規登録」（i18n の signup）
 * @internal
 */
export function signupButtonLabel(): string {
	return (instance as { registrationMode?: string }).registrationMode ===
		"approval"
		? "登録申請"
		: i18n.ts.signup;
}
