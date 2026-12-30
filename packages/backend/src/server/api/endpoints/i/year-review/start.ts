/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の集計を始める API。
 *
 * @remarks
 * 集計はジョブで行い、この API はすぐに返る。終わると本人に通知が届く。
 * 集計中にもう一度呼んでも、ジョブは増えない。
 *
 * @internal
 */
import { HOUR } from "@/const.js";
import {
	canCreateYearReview,
	getYearReviewYear,
} from "@/misc/year-review-period.js";
import { createYearReviewJob } from "@/queue/index.js";
import define from "../../../define.js";
import { ApiError } from "../../../error.js";

export const meta = {
	tags: ["account"],
	requireCredential: true,
	secure: true,
	description: "自分の 1 年間の活動の集計を始める。年末年始の期間だけ利用できる。",
	limit: {
		duration: HOUR,
		max: 5,
	},
	errors: {
		notAvailable: {
			message: "Year review is not available now.",
			code: "YEAR_REVIEW_NOT_AVAILABLE",
			id: "4b0e2f0c-52f4-4a0a-8a0b-7d3f1f6f9c11",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {},
	required: [],
} as const;

export default define(meta, paramDef, async (_ps, me) => {
	const now = new Date();
	if (!canCreateYearReview(now)) throw new ApiError(meta.errors.notAvailable);
	await createYearReviewJob({ id: me.id }, getYearReviewYear(now));
});
