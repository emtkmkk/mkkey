/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の集計ジョブ。集計して保存し、本人に通知する。
 *
 * @remarks
 * - 集計に時間がかかっても、本人がページを閉じて待てるようにジョブで行う。
 * - 失敗したときはキューが 1 回だけやり直し、それでも駄目なら失敗したことを通知する。
 *
 * @see {@link services/year-review} 集計
 * @internal
 */
import type Bull from "bull";
import config from "@/config/index.js";
import { getYearReviewYear } from "@/misc/year-review-period.js";
import type { DbYearReviewJobData } from "@/queue/types.js";
import { createNotification } from "@/services/create-notification.js";
import { buildYearReview } from "@/services/year-review.js";
import { queueLogger } from "../../logger.js";

const logger = queueLogger.createSubLogger("year-review");

/**
 * 1 年分を集計し、終わったら本人に通知する。
 *
 * @param job - 対象のユーザーと年
 * @throws 集計に失敗したとき（キューがやり直しの判断に使う）
 * @internal
 */
export async function yearReview(
	job: Bull.Job<DbYearReviewJobData>,
): Promise<void> {
	const { user, year } = job.data;
	logger.info(`Building year review ${year} of ${user.id} ...`);

	try {
		await buildYearReview(user.id, year);
	} catch (err) {
		const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
		if (isLastAttempt) await notify(user.id, year, false);
		throw err;
	}

	await notify(user.id, year, true);
	logger.succ(`Year review ${year} of ${user.id} is ready`);
}

/**
 * 集計の結果を通知する。
 *
 * @remarks
 * 通知を作れなくても集計は終わっているので、ジョブは失敗にしない（やり直すと重い集計をもう一度行うため）。
 *
 * @param userId - 通知する相手
 * @param year - 年
 * @param succeeded - 集計できたかどうか
 */
async function notify(
	userId: string,
	year: number,
	succeeded: boolean,
): Promise<void> {
	// 待っている間に次の年の期間が始まると、ページを開いても見られないので知らせない
	if (getYearReviewYear(new Date()) !== year) return;
	try {
		await createNotification(userId, "app", {
			customHeader: succeeded
				? `${year}年の振り返りができました`
				: `${year}年の振り返りを作れませんでした`,
			customBody: `${
				succeeded
					? "こちらから見られます。"
					: "お手数ですが、時間をおいてもう一度お試しください。"
			}\n${config.url}/my/year-review`,
		});
	} catch (err) {
		logger.error(`Failed to notify year review of ${userId}: ${err}`);
	}
}
