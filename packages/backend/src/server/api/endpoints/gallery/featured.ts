/**
 * @packageDocumentation
 *
 * 直近の注目ギャラリー投稿一覧 API。
 *
 * @internal
 */
import { DAY } from "@/const.js";
import { GalleryPosts } from "@/models/index.js";
import define from "../../define.js";
import { generateSigninRequiredQuery } from "../../common/signin-required.js";

export const meta = {
	tags: ["gallery"],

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
			ref: "GalleryPost",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {},
	required: [],
} as const;

export default define(meta, paramDef, async (ps, me) => {
        const activeThreshold = new Date(Date.now() - 60 * DAY);

        const query = GalleryPosts.createQueryBuilder("post")
                .innerJoinAndSelect("post.user", "user")
                .where("post.createdAt > :date", {
                        date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3),
                })
                .andWhere("post.likedCount > 0")
                .andWhere("user.isDeleted = false")
                .andWhere(
                        "(user.updatedAt IS NULL OR user.updatedAt >= :activeThreshold)",
                        { activeThreshold },
                )
                .orderBy("post.likedCount", "DESC");

        generateSigninRequiredQuery(query, me, "post");

	const posts = await query.take(10).getMany();

	return await GalleryPosts.packMany(posts, me);
});
