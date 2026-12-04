/**
 * @packageDocumentation
 *
 * 登録申請の申請者にメッセージを送る（`admin/signup-requests/send-message`）。
 *
 * @remarks
 * - 追加情報のお願いなどに使う。決まった依頼文はなく、書いた内容をそのままメールに入れる（D23）。
 * - 送ると申請は返信待ちになり、申請者が状況確認ページから返信すると審査待ちに戻る。
 * - モデレーションログに残す。
 *
 * @see {@link services/signup-request} 処理の本体
 * @internal
 */
import define from "../../../define.js";
import {
	SIGNUP_REQUEST_MESSAGE_MAX,
	sendSignupRequestMessage,
} from "@/services/signup-request.js";
import { withSignupRequestErrors } from "./_error.js";

export const meta = {
	tags: ["admin"],

	requireCredential: true,
	requireModerator: true,
	kind: "write:admin:signup-requests",
} as const;

export const paramDef = {
	type: "object",
	properties: {
		id: { type: "string", format: "misskey:id" },
		text: { type: "string", minLength: 1, maxLength: SIGNUP_REQUEST_MESSAGE_MAX },
	},
	required: ["id", "text"],
} as const;

export default define(meta, paramDef, async (ps, me) => {
	await withSignupRequestErrors(() =>
		sendSignupRequestMessage(ps.id, me, ps.text),
	);
});
