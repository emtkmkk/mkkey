/**
 * @packageDocumentation
 *
 * 審査中の登録申請の一覧（`admin/signup-requests/list`）。
 *
 * @remarks
 * - 管理者・モデレーターだけが使える。
 * - 審査待ち（pending）と返信待ち（awaitingReply）を、申請の古い順に返す。メール確認前のものは返さない。
 * - メールアドレスはドメイン（`@` より後ろ）だけ返す。IP は審査の判断材料として返す（D13）。
 *
 * @see {@link services/signup-request} 処理の本体
 * @internal
 */
import define from "../../../define.js";
import { listSignupRequestsForModerators } from "@/services/signup-request.js";

export const meta = {
	tags: ["admin"],

	requireCredential: true,
	requireModerator: true,
	kind: "read:admin:signup-requests",

	res: {
		type: "array",
		optional: false,
		nullable: false,
		items: {
			type: "object",
			optional: false,
			nullable: false,
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {},
	required: [],
} as const;

export default define(meta, paramDef, async () => {
	return await listSignupRequestsForModerators();
});
