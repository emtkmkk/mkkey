import define from "../../../define.js";
import { generateSigninRequiredQuery } from "../../../common/signin-required.js";
import { GalleryPosts } from "@/models/index.js";
import { makePaginationQuery } from "../../../common/make-pagination-query.js";

export const meta = {
	tags: ["users", "gallery"],
	requireCredentialPrivateMode: true,

	description: "指定ユーザーが投稿したギャラリー投稿一覧を取得します。",

	res: {
		type: "array",
		optional: false,
		nullable: false,
		items: {
			type: "object",
			optional: false,
			nullable: false,
			ref: "GalleryPost",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {
		userId: { type: "string", format: "misskey:id" },
		limit: { type: "integer", minimum: 1, maximum: 100, default: 10 },
		sinceId: { type: "string", format: "misskey:id" },
		untilId: { type: "string", format: "misskey:id" },
	},
	required: ["userId"],
} as const;

export default define(meta, paramDef, async (ps, user) => {
	const query = makePaginationQuery(
		GalleryPosts.createQueryBuilder("post"),
		ps.sinceId,
		ps.untilId,
	).andWhere("post.userId = :userId", { userId: ps.userId });

	generateSigninRequiredQuery(query, user, "post");

	const posts = await query.take(ps.limit).getMany();

	return await GalleryPosts.packMany(posts, user);
});
