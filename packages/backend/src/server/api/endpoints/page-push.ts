import { publishMainStream } from "@/services/stream.js";
import { Users, Pages } from "@/models/index.js";
import define from "../define.js";
import { ApiError } from "../error.js";

export const meta = {
	requireCredential: true,
	secure: true,

	errors: {
		noSuchPage: {
			message: "ページが存在しません。",
			code: "NO_SUCH_PAGE",
			id: "4a13ad31-6729-46b4-b9af-e86b265c2e74",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {
		pageId: { type: "string", format: "misskey:id" },
		event: { type: "string" },
		var: {},
	},
	required: ["pageId", "event"],
} as const;

export default define(meta, paramDef, async (ps, user) => {
	const page = await Pages.findOneBy({ id: ps.pageId });
	// 非公開のページは、作者以外には存在しないものとして扱う（pages/show と同じ）
	if (page == null || (!page.isPublic && page.userId !== user.id)) {
		throw new ApiError(meta.errors.noSuchPage);
	}

	publishMainStream(page.userId, "pageEvent", {
		pageId: ps.pageId,
		event: ps.event,
		var: ps.var,
		userId: user.id,
		user: await Users.pack(
			user.id,
			{ id: page.userId },
			{
				detail: true,
			},
		),
	});
});
