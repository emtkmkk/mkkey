/**
 * @packageDocumentation
 *
 * アカウントに登録するメールアドレスが使えるかどうかの検証。
 *
 * @remarks
 * 新規登録・登録申請・メールアドレス変更・メール指定招待と、入力中の空き確認で共通して使う。
 *
 * @internal
 */
import { validate as validateEmail } from "deep-email-validator";
import { UserProfiles } from "@/models/index.js";
import { fetchMeta } from "@/misc/fetch-meta.js";
import { isBlockedEmailDomain } from "@/misc/blocked-email-domain.js";

/**
 * メールアドレスが使えない理由
 *
 * @remarks
 * クライアントの翻訳 `_emailUnavailable` のキーと対応している。
 *
 * @internal
 */
export type EmailUnavailableReason =
	| "used"
	| "format"
	| "disposable"
	| "mx"
	| "smtp"
	| "blockedDomain";

/**
 * アカウントに登録するメールアドレスとして使えるかを検証する
 *
 * @param emailAddress - 検証するメールアドレス
 * @returns 使えるかどうかと、使えない理由（理由を特定できないときは null）
 *
 * @remarks
 * NB: 戻り値はオブジェクトなので、そのまま真偽判定せず必ず `available` を見ること。
 *
 * @internal
 */
export async function validateEmailForAccount(emailAddress: string): Promise<{
	available: boolean;
	reason: EmailUnavailableReason | null;
}> {
	// サーバー設定（メールの検証の有効・無効）に関係なく拒否する。通信が要らないので最初に見る
	if (isBlockedEmailDomain(emailAddress)) {
		return { available: false, reason: "blockedDomain" };
	}

	const meta = await fetchMeta();

	const exist = await UserProfiles.countBy({
		emailVerified: true,
		email: emailAddress,
	});

	// 検証を省略するときは reason 無しの { valid: true } を使うため、両方に合う形で宣言する
	const validated: { valid: boolean; reason?: string } = meta.enableActiveEmailValidation
		? await validateEmail({
				email: emailAddress,
				validateRegex: true,
				validateMx: true,
				validateTypo: false, // TLDを見ているみたいだけどclubとか弾かれるので
				validateDisposable: true, // 捨てアドかどうかチェック
				validateSMTP: false, // 日本だと25ポートが殆どのプロバイダーで塞がれていてタイムアウトになるので
		  })
		: { valid: true };

	const available = exist === 0 && validated.valid;

	return {
		available,
		reason: available
			? null
			: exist !== 0
			? "used"
			: validated.reason === "regex"
			? "format"
			: validated.reason === "disposable"
			? "disposable"
			: validated.reason === "mx"
			? "mx"
			: validated.reason === "smtp"
			? "smtp"
			: null,
	};
}
