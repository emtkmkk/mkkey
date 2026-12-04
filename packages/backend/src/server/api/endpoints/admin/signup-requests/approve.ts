/**
 * @packageDocumentation
 *
 * 登録申請を承認する（`admin/signup-requests/approve`）。
 *
 * @remarks
 * - 申請時の ID・パスワード・メールアドレスでアカウントを作り、申請者に承認メールを送る。
 * - アカウントを作れなかったとき（ID がもう使われているなど）は申請を残してエラーを返す。
 * - モデレーションログに残す（D15）。
 *
 * @see {@link services/signup-request} 処理の本体
 * @internal
 */
import define from "../../../define.js";
import { approveSignupRequest } from "@/services/signup-request.js";
import { withSignupRequestErrors } from "./_error.js";

export const meta = {
	tags: ["admin"],

	requireCredential: true,
	requireModerator: true,
	kind: "write:admin:signup-requests",

	res: {
		type: "object",
		optional: false,
		nullable: false,
		properties: {
			userId: { type: "string", optional: false, nullable: false },
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {
		id: { type: "string", format: "misskey:id" },
	},
	required: ["id"],
} as const;

export default define(meta, paramDef, async (ps, me) => {
	return await withSignupRequestErrors(() => approveSignupRequest(ps.id, me));
});
