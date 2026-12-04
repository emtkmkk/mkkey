/**
 * @packageDocumentation
 *
 * 登録申請を却下する（`admin/signup-requests/reject`）。
 *
 * @remarks
 * - 申請を消し、申請者に却下のメールを送る。同じメールアドレスでは 30 日間再申請できない（D12）。
 * - 理由（`reason`）は任意。空ならメールに理由を書かない（D18）。
 * - モデレーションログに残す（D15）。
 *
 * @see {@link services/signup-request} 処理の本体
 * @internal
 */
import define from "../../../define.js";
import { rejectSignupRequest } from "@/services/signup-request.js";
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
		reason: { type: "string", nullable: true, maxLength: 2048 },
	},
	required: ["id"],
} as const;

export default define(meta, paramDef, async (ps, me) => {
	await withSignupRequestErrors(() =>
		rejectSignupRequest(ps.id, me, ps.reason ?? null),
	);
});
