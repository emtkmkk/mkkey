/**
 * @packageDocumentation
 *
 * 受け付けないメールアドレスのドメインの判定。
 *
 * @remarks
 * DB や外部通信に依存しない純粋な判定だけを置く。
 * 実際の拒否は services/validate-email-for-account から行う。
 *
 * @internal
 */

/**
 * 受け付けないドメインの一覧（サブドメインも含めて拒否する）
 *
 * @remarks
 * - `ed.jp`: 学校・教育機関向け。外部からのメールを受け取れないことが多く、確認メールが届かない。
 *
 * NOTE: 拒否の文言（`_emailUnavailable.blockedDomain` と {@link EMAIL_DOMAIN_BLOCKED_ERROR}）は
 * ed.jp を前提にしている。ほかの種類のドメインを足すときは文言も見直すこと。
 *
 * @internal
 */
const BLOCKED_EMAIL_DOMAINS = ["ed.jp"] as const;

/**
 * 受け付けないドメインのときに API が返すエラー（登録・変更・招待で共通）
 *
 * @internal
 */
export const EMAIL_DOMAIN_BLOCKED_ERROR = {
	message:
		"学校・教育機関のメールアドレス（ed.jp）は、確認メールが届かないことが多いため使用できません。別のメールアドレスを入力してください。",
	code: "EMAIL_DOMAIN_BLOCKED",
	id: "7d0c5b1e-93a4-4f26-8e7b-c1a52f6d4038",
} as const;

/**
 * 受け付けないドメインのメールアドレスかどうかを判定する
 *
 * @param emailAddress - 判定するメールアドレス（前後の空白や大文字が混ざっていてもよい）
 * @returns 受け付けないドメイン、またはそのサブドメインなら true
 *
 * @remarks
 * 単純な末尾一致にすると `speed.jp` のような無関係なドメインまで拒否するため、
 * ドットの区切りで比べる。
 *
 * @internal
 */
export function isBlockedEmailDomain(emailAddress: string): boolean {
	const domain = emailAddress
		.slice(emailAddress.lastIndexOf("@") + 1)
		.trim()
		.toLowerCase()
		// 末尾のドットは DNS 上同じドメインを指すため、すり抜けないように取り除く
		.replace(/\.$/, "");

	return BLOCKED_EMAIL_DOMAINS.some(
		(blocked) => domain === blocked || domain.endsWith(`.${blocked}`),
	);
}
