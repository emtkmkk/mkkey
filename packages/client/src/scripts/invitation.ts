/**
 * @packageDocumentation
 *
 * 発行した招待を、招待 URL として見せる。
 *
 * @remarks
 * - 招待は URL で渡す（D19・D20）。URL を開くと、コードが入った登録画面になる。
 * - 見せると同時にクリップボードへコピーする（そのまま相手に貼れるように）。
 * - 古いサーバーが `url` を返さないときは、この画面のホストからコードで URL を組み立てる。
 *
 * @internal
 */
import * as os from "@/os";
import { url as localUrl } from "@/config";
import copyToClipboard from "@/scripts/copy-to-clipboard";

/**
 * 招待 URL をコピーし、ダイアログで見せる。
 *
 * @param invite - 発行 API（admin/invite・admin/invite-email）の応答
 * @param note - URL の下に添える注意書き（有効期限など）
 * @returns なし
 * @internal
 */
export function showInvitation(
	invite: { code: string; url?: string },
	note: string,
): void {
	const invitationUrl =
		invite.url ?? `${localUrl}/invite/${encodeURIComponent(invite.code)}`;
	copyToClipboard(invitationUrl);
	os.alert({
		type: "info",
		title: "招待 URL をコピーしました",
		text: `${invitationUrl}\n\n${note}`,
	});
}
