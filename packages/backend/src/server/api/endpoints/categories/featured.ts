import { EmojiCustomCategories } from "@/models/index.js";
import define from "../../define.js";
import { generateSigninRequiredQuery } from "../../common/signin-required.js";
import { makePaginationQuery } from "../../common/make-pagination-query.js";

export const meta = {
	tags: ["categories"],

	requireCredential: false,
	requireCredentialPrivateMode: true,

	res: {
		type: "array",
		optional: false,
		nullable: false,
		items: {
			type: "object",
			optional: false,
			nullable: false,
			ref: "EmojiCustomCategory",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {
		limit: { type: "integer", minimum: 1, maximum: 100, default: 10 },
		sinceId: { type: "string", format: "misskey:id" },
		untilId: { type: "string", format: "misskey:id" },
	},
	required: [],
} as const;

export default define(meta, paramDef, async (ps, me) => {
	const query = makePaginationQuery(
		EmojiCustomCategories.createQueryBuilder("category"),
		ps.sinceId,
		ps.untilId,
	);

	generateSigninRequiredQuery(query, me, "category");

	const categories = await query.take(ps.limit || 10).getMany();

	return await EmojiCustomCategories.packMany(categories, me);
});
