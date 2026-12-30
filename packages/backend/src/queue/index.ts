import type httpSignature from "@peertube/http-signature";
import { v4 as uuid } from "uuid";

import config from "@/config/index.js";
import type { DriveFile } from "@/models/entities/drive-file.js";
import type { IActivity } from "@/remote/activitypub/type.js";
import type { Webhook, webhookDeliverTypes } from "@/models/entities/webhook.js";
import { envOption } from "../env.js";

import processDeliver from "./processors/deliver.js";
import processInbox from "./processors/inbox.js";
import processDb from "./processors/db/index.js";
import processObjectStorage from "./processors/object-storage/index.js";
import processSystemQueue from "./processors/system/index.js";
import processWebhookDeliver from "./processors/webhook-deliver.js";
import processBackground from "./processors/background/index.js";
import processNoteApDeliver from "./processors/note-ap-deliver.js";
import { endedPollNotification } from "./processors/ended-poll-notification.js";
import { deliverJobLogger, noteApDeliverLogger, queueLogger } from "./logger.js";
import { getJobInfo } from "./get-job-info.js";
import type { PushNoticePayload } from "@/misc/push-notification-types.js";
import { clearDelayedRetry, markDelayedRetry } from "./delayed-retry-reason.js";
import { adaptiveQueueWrap } from "./adaptive-queue-throttle.js";

import {
	getDeliverJobTimeoutMs,
	getInboxJobTimeoutMs,
	getNoteApDeliverJobTimeoutMs,
} from "./job-timeouts.js";
import { isHostCircuitOpenError, shouldBypassDeliver } from "@/services/instance-health/index.js";
import {
	systemQueue,
	dbQueue,
	deliverQueue,
	inboxQueue,
	objectStorageQueue,
	endedPollNotificationQueue,
	webhookDeliverQueue,
	backgroundQueue,
	noteApDeliverQueue,
} from "./queues.js";
import type { NoteApDeliverJobData, ThinUser } from "./types.js";
import type { User } from "@/models/entities/user.js";

function renderError(e: Error): any {
	return {
		stack: e.stack,
		message: e.message,
		name: e.name,
	};
}

const systemLogger = queueLogger.createSubLogger("system");
const deliverLogger = deliverJobLogger;
const webhookLogger = queueLogger.createSubLogger("webhook");
const inboxLogger = queueLogger.createSubLogger("inbox");
const dbLogger = queueLogger.createSubLogger("db");
const objectStorageLogger = queueLogger.createSubLogger("objectStorage");

systemQueue
	.on("waiting", (jobId) => systemLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) => systemLogger.debug(`active id=${job.id}`))
	.on("completed", (job, result) =>
		systemLogger.debug(`completed(${result}) id=${job.id}`),
	)
	.on("failed", (job, err) =>
		systemLogger.warn(`failed(${err}) id=${job.id}`, {
			job,
			e: renderError(err),
		}),
	)
	.on("error", (job: any, err: Error) =>
		systemLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) => systemLogger.warn(`stalled id=${job.id}`));

deliverQueue
	.on("waiting", (jobId) => deliverLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) => {
		clearDelayedRetry("deliver", job.id);
		deliverLogger.debug(`active ${getJobInfo(job, true)} to=${job.data.to}`);
	})
	.on("completed", (job, result) => {
		clearDelayedRetry("deliver", job.id);
		deliverLogger.debug(
			`completed(${result}) ${getJobInfo(job, true)} to=${job.data.to}`,
		);
	})
	.on("failed", (job, err) => {
		markDelayedRetry("deliver", job, err);
		// サーキットブレーカーで送らずに返したものは想定内なので、warn にしない（ログが大量に出るのを防ぐ）
		if (isHostCircuitOpenError(err)) {
			deliverLogger.debug(`skipped(${err}) ${getJobInfo(job)} to=${job.data.to}`);
			return;
		}
		deliverLogger.warn(`failed(${err}) ${getJobInfo(job)} to=${job.data.to}`);
	})
	.on("error", (job: any, err: Error) =>
		deliverLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) =>
		deliverLogger.warn(`stalled ${getJobInfo(job)} to=${job.data.to}`),
	);

inboxQueue
	.on("waiting", (jobId) => inboxLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) => {
		clearDelayedRetry("inbox", job.id);
		inboxLogger.debug(`active ${getJobInfo(job, true)}`);
	})
	.on("completed", (job, result) => {
		clearDelayedRetry("inbox", job.id);
		inboxLogger.debug(`completed(${result}) ${getJobInfo(job, true)}`);
	})
	.on("failed", (job, err) => {
		markDelayedRetry("inbox", job, err);
		inboxLogger.warn(
			`failed(${err}) ${getJobInfo(job)} activity=${
				job.data.activity ? job.data.activity.id : "none"
			}`,
			{ job, e: renderError(err) },
		);
	})
	.on("error", (job: any, err: Error) =>
		inboxLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) =>
		inboxLogger.warn(
			`stalled ${getJobInfo(job)} activity=${
				job.data.activity ? job.data.activity.id : "none"
			}`,
		),
	);

dbQueue
	.on("waiting", (jobId) => dbLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) => dbLogger.debug(`active id=${job.id}`))
	.on("completed", (job, result) =>
		dbLogger.debug(`completed(${result}) id=${job.id}`),
	)
	.on("failed", (job, err) =>
		dbLogger.warn(`failed(${err}) id=${job.id}`, { job, e: renderError(err) }),
	)
	.on("error", (job: any, err: Error) =>
		dbLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) => dbLogger.warn(`stalled id=${job.id}`));

objectStorageQueue
	.on("waiting", (jobId) => objectStorageLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) => objectStorageLogger.debug(`active id=${job.id}`))
	.on("completed", (job, result) =>
		objectStorageLogger.debug(`completed(${result}) id=${job.id}`),
	)
	.on("failed", (job, err) =>
		objectStorageLogger.warn(`failed(${err}) id=${job.id}`, {
			job,
			e: renderError(err),
		}),
	)
	.on("error", (job: any, err: Error) =>
		objectStorageLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) => objectStorageLogger.warn(`stalled id=${job.id}`));

webhookDeliverQueue
	.on("waiting", (jobId) => webhookLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) =>
		webhookLogger.debug(`active ${getJobInfo(job, true)} to=${job.data.to}`),
	)
	.on("completed", (job, result) =>
		webhookLogger.debug(
			`completed(${result}) ${getJobInfo(job, true)} to=${job.data.to}`,
		),
	)
	.on("failed", (job, err) =>
		webhookLogger.warn(`failed(${err}) ${getJobInfo(job)} to=${job.data.to}`),
	)
	.on("error", (job: any, err: Error) =>
		webhookLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) =>
		webhookLogger.warn(`stalled ${getJobInfo(job)} to=${job.data.to}`),
	);

noteApDeliverQueue
	.on("waiting", (jobId) => noteApDeliverLogger.debug(`waiting id=${jobId}`))
	.on("active", (job) =>
		noteApDeliverLogger.debug(`active ${getJobInfo(job, true)}`),
	)
	.on("completed", (job, result) =>
		noteApDeliverLogger.debug(`completed(${result}) ${getJobInfo(job, true)}`),
	)
	.on("failed", (job, err) =>
		noteApDeliverLogger.warn(`failed(${err}) ${getJobInfo(job)}`),
	)
	.on("error", (job: any, err: Error) =>
		noteApDeliverLogger.error(`error ${err}`, { job, e: renderError(err) }),
	)
	.on("stalled", (job) =>
		noteApDeliverLogger.warn(`stalled ${getJobInfo(job)}`),
	);

export function deliver(
	user: ThinUser,
	content: unknown,
	to: string | null,
	isSharedInbox?: boolean,
) {
	if (content == null) return null;
	if (to == null) return null;

	const data = {
		user: {
			id: user.id,
		},
		content,
		to,
		isSharedInbox: isSharedInbox ?? false,
	};

	return deliverQueue.add(data, {
		attempts: config.deliverJobMaxAttempts || 12,
		timeout: getDeliverJobTimeoutMs(),
		backoff: {
			type: "apBackoff",
		},
		removeOnComplete: true,
		removeOnFail: true,
	});
}

export function inbox(
	activity: IActivity,
	signature: httpSignature.IParsedSignature,
	user?: ThinUser,
) {
	const data = {
		activity: activity,
		signature,
		user: user ?? undefined,
	};

	return inboxQueue.add(data, {
		attempts: config.inboxJobMaxAttempts || 8,
		timeout: getInboxJobTimeoutMs(),
		backoff: {
			type: "apBackoff",
		},
		removeOnComplete: true,
		removeOnFail: true,
	});
}

export function createDeleteDriveFilesJob(user: ThinUser) {
	return dbQueue.add(
		"deleteDriveFiles",
		{
			user: user,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createExportCustomEmojisJob(user: ThinUser) {
	return dbQueue.add(
		"exportCustomEmojis",
		{
			user: user,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

/** 「今年の振り返り」の集計ジョブの id。同じ人・同じ年のジョブを 1 つに保つために固定する */
const yearReviewJobId = (userId: string, year: number) =>
	`yearReview-${userId}-${year}`;

/**
 * 「今年の振り返り」の集計ジョブを追加する。
 *
 * @remarks
 * 同じ id のジョブが残っている間は、追加しても増えない。終わったジョブは消すので、後からやり直せる。
 *
 * @param user - 対象のユーザー
 * @param year - 年
 * @internal
 */
export function createYearReviewJob(user: ThinUser, year: number) {
	return dbQueue.add(
		"yearReview",
		{ user, year },
		{
			jobId: yearReviewJobId(user.id, year),
			attempts: 2,
			backoff: 60 * 1000,
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

/**
 * 「今年の振り返り」の集計が、待機中か実行中かを返す。
 *
 * @param userId - 対象のユーザー
 * @param year - 年
 * @returns 集計が終わっていなければ true
 * @internal
 */
export async function isYearReviewProcessing(
	userId: string,
	year: number,
): Promise<boolean> {
	return (await dbQueue.getJob(yearReviewJobId(userId, year))) != null;
}

export function createExportNotesJob(user: ThinUser) {
	return dbQueue.add(
		"exportNotes",
		{
			user: user,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createExportFollowingJob(
	user: ThinUser,
	excludeMuting = false,
	excludeInactive = false,
) {
	return dbQueue.add(
		"exportFollowing",
		{
			user: user,
			excludeMuting,
			excludeInactive,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createExportMuteJob(user: ThinUser) {
	return dbQueue.add(
		"exportMute",
		{
			user: user,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createExportBlockingJob(user: ThinUser) {
	return dbQueue.add(
		"exportBlocking",
		{
			user: user,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createExportUserListsJob(user: ThinUser) {
	return dbQueue.add(
		"exportUserLists",
		{
			user: user,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createImportFollowingJob(
	user: ThinUser,
	fileId: DriveFile["id"],
) {
	return dbQueue.add(
		"importFollowing",
		{
			user: user,
			fileId: fileId,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createImportPostsJob(
	user: ThinUser,
	fileId: DriveFile["id"],
	signatureCheck: boolean,
) {
	return dbQueue.add(
		"importPosts",
		{
			user: user,
			fileId: fileId,
			signatureCheck: signatureCheck,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createImportMutingJob(user: ThinUser, fileId: DriveFile["id"]) {
	return dbQueue.add(
		"importMuting",
		{
			user: user,
			fileId: fileId,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createImportBlockingJob(
	user: ThinUser,
	fileId: DriveFile["id"],
) {
	return dbQueue.add(
		"importBlocking",
		{
			user: user,
			fileId: fileId,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createImportUserListsJob(
	user: ThinUser,
	fileId: DriveFile["id"],
) {
	return dbQueue.add(
		"importUserLists",
		{
			user: user,
			fileId: fileId,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createImportCustomEmojisJob(
	user: ThinUser,
	fileId: DriveFile["id"],
) {
	return dbQueue.add(
		"importCustomEmojis",
		{
			user: user,
			fileId: fileId,
		},
	);
}

export function createDeleteAccountJob(
	user: ThinUser,
	opts: {
		soft?: boolean;
		followedDeletedNotifiedIds?: User["id"][];
	} = {},
) {
	return dbQueue.add(
		"deleteAccount",
		{
			user: user,
			soft: opts.soft,
			followedDeletedNotifiedIds: opts.followedDeletedNotifiedIds,
		},
		{
			removeOnComplete: true,
		},
	);
}

export function createDeleteObjectStorageFileJob(key: string) {
	return objectStorageQueue.add(
		"deleteFile",
		{
			key: key,
		},
		{
			removeOnComplete: true,
			removeOnFail: true,
		},
	);
}

export function createCleanRemoteFilesJob() {
	return objectStorageQueue.add(
		"cleanRemoteFiles",
		{},
		{
		},
	);
}

/**
 * 管理者からの一斉プッシュ告知を予約する。
 *
 * @remarks
 * プッシュ専用の告知で、アプリ内通知は作られない。
 *
 * @param payload - 告知内容（title / body / url / tag）
 * @internal
 */
export function createBroadcastPushNoticeJob(payload: PushNoticePayload) {
	return systemQueue.add(
		"broadcastPushNotice",
		{ payload },
		{
			removeOnComplete: true,
			removeOnFail: false,
		},
	);
}

/**
 * Bluesky ブリッジの follow / like を書く・消すジョブを積む。
 *
 * @remarks
 * 中身とやり直しの設定は {@link remote/atproto/records} が決める。処理は bg キューで行う。
 *
 * @param name - ジョブの種類
 * @param data - 操作したユーザーと対象
 * @param opts - やり直しの設定
 * @returns 積んだジョブ
 * @internal
 */
export function createAtprotoRecordJob(
	name: "atprotoFollow" | "atprotoUnfollow" | "atprotoLike" | "atprotoUnlike",
	data: { userId: string; targetId: string },
	opts: { attempts: number; backoff: { type: string; delay: number } },
) {
	return backgroundQueue.add(name, data, {
		...opts,
		removeOnComplete: true,
		removeOnFail: true,
	});
}

export function createIndexAllNotesJob(data = {}) {
	return backgroundQueue.add("indexAllNotes", data, {
		removeOnComplete: true,
		removeOnFail: true,
	});
}

export function createNoteApDeliverJob(data: NoteApDeliverJobData) {
	return noteApDeliverQueue.add(data, {
		attempts: config.deliverJobMaxAttempts || 12,
		timeout: getNoteApDeliverJobTimeoutMs(),
		backoff: {
			type: "apBackoff",
		},
		removeOnComplete: true,
		removeOnFail: true,
	});
}

export function webhookDeliver(
	webhook: Webhook,
	type: typeof webhookDeliverTypes[number],
	content: unknown,
) {
	const data = {
		type,
		content,
		webhookId: webhook.id,
		userId: webhook.userId,
		to: webhook.url,
		secret: webhook.secret,
		createdAt: Date.now(),
		eventId: uuid(),
	};

	return webhookDeliverQueue.add(data, {
		attempts: 4,
		timeout: 1 * 60 * 1000, // 1min
		backoff: {
			type: "apBackoff",
		},
		removeOnComplete: true,
		removeOnFail: true,
	});
}

export default function () {
	if (envOption.onlyServer) return;

	deliverQueue.process(
		config.deliverJobConcurrency || 128,
		adaptiveQueueWrap("deliver", processDeliver, shouldBypassDeliver),
	);
	inboxQueue.process(
		config.inboxJobConcurrency || 16,
		adaptiveQueueWrap("inbox", processInbox),
	);
	endedPollNotificationQueue.process(endedPollNotification);
	webhookDeliverQueue.process(
		64,
		adaptiveQueueWrap("webhookDeliver", processWebhookDeliver),
	);
	noteApDeliverQueue.process(
		config.deliverJobConcurrency || 128,
		adaptiveQueueWrap("noteApDeliver", processNoteApDeliver),
	);
	processDb(dbQueue, adaptiveQueueWrap);
	processObjectStorage(objectStorageQueue, adaptiveQueueWrap);
	processBackground(backgroundQueue, adaptiveQueueWrap);

	systemQueue.add(
		"tickCharts",
		{},
		{
			repeat: { cron: "55 * * * *" },
			removeOnComplete: true,
		},
	);

	systemQueue.add(
		"resyncCharts",
		{},
		{
			repeat: { cron: "50 3 * * *" },
			removeOnComplete: true,
		},
	);

	systemQueue.add(
		"cleanCharts",
		{},
		{
			repeat: { cron: "50 3 * * *" },
			removeOnComplete: true,
		},
	);

	systemQueue.add(
		"clean",
		{},
		{
			attempts: 10,
			repeat: { cron: "50 3 * * *" },
			jobId: "clean",
		},
	);

	systemQueue.add(
		"checkExpiredMutings",
		{},
		{
			repeat: { cron: "*/5 * * * *" },
			removeOnComplete: true,
		},
	);

	systemQueue.add(
		"cleanEmojis",
		{},
		{
			repeat: { cron: "50 3 * * *" },
			jobId: "clean-emojis",
		},
	);

	systemQueue.add(
		"cleanReactions",
		{},
		{
			repeat: { cron: "0 15 * * *" },
			jobId: "clean-reactions",
		},
	);

	systemQueue.add(
		"cleanAntennaNotes",
		{},
		{
			repeat: { cron: "0 15 * * *" },
			jobId: "clean-antennanotes",
		},
	);

	// 自動停止中の配送先サーバの生存確認（services/instance-health）。旧 checkSuspendedInstances の置き換え
	systemQueue.add(
		"probeInstances",
		{},
		{
			repeat: { cron: "*/10 * * * *" },
			jobId: "probe-instances",
			removeOnComplete: true,
		},
	);

	// CHANGED（2026-11-21）: checkSuspendedInstances を廃止した。Redis に残る repeatable の登録を消す。
	// 消さないと、処理する関数が無いジョブが毎日 1 件ずつ失敗として溜まる。
	void (async () => {
		try {
			for (const repeatable of await systemQueue.getRepeatableJobs()) {
				if (repeatable.name === "checkSuspendedInstances") {
					await systemQueue.removeRepeatableByKey(repeatable.key);
					systemLogger.info(`Removed obsolete repeatable job: ${repeatable.key}`);
				}
			}
		} catch (err) {
			systemLogger.warn(`Failed to remove checkSuspendedInstances repeatable jobs: ${err}`);
		}
	})();

	/**
	 * tz 付き repeatable ジョブを登録する。
	 *
	 * NOTE: cron/tz を変更すると旧設定の repeatable ジョブが Redis に残留して
	 * 二重実行になるため、登録前に同名で設定が一致しないエントリを掃除する。
	 */
	const addTzAwareRepeatableJob = (
		name: string,
		jobId: string,
		repeat: { cron: string; tz: string },
	) => {
		void (async () => {
			try {
				const repeatableJobs = await systemQueue.getRepeatableJobs();
				for (const repeatable of repeatableJobs) {
					if (
						repeatable.name === name &&
						(repeatable.cron !== repeat.cron || repeatable.tz !== repeat.tz)
					) {
						await systemQueue.removeRepeatableByKey(repeatable.key);
						systemLogger.info(
							`Removed outdated repeatable job: ${repeatable.key}`,
						);
					}
				}
			} catch (err) {
				systemLogger.warn(
					`Failed to clean up outdated ${name} repeatable jobs: ${err}`,
				);
			}
			systemQueue.add(name, {}, { repeat, jobId });
		})();
	};

	// 休眠アカウント（投稿1000以下・3ヶ月未活動）への自動削除予告メール（1日1回・JST 18時）
	addTzAwareRepeatableJob("warnInactiveDeletion", "warn-inactive-deletion", {
		cron: "0 18 * * *",
		tz: "Asia/Tokyo",
	});

	// 予約されたアカウント削除の実行（1日1回・JST 2時）。
	// NB: 時刻を変えるときは misc/account-deletion-schedule.ts の ACCOUNT_DELETION_HOUR_JST も合わせる
	addTzAwareRepeatableJob(
		"executeScheduledAccountDeletions",
		"execute-scheduled-account-deletions",
		{
			cron: "0 2 * * *",
			tz: "Asia/Tokyo",
		},
	);
	// 2 時にサーバーが止まっていた分を拾うため、起動時にも 1 回確かめる（予定日時を過ぎたものだけを消す）
	systemQueue.add(
		"executeScheduledAccountDeletions",
		{},
		{
			delay: 60 * 1000,
			jobId: "execute-scheduled-account-deletions-on-startup",
			removeOnComplete: true,
			removeOnFail: true,
		},
	);

	// 未読通知サマリーメール（1日1回・JST 12時。休眠警告と時間帯を分けて SMTP 負荷を分散）
	addTzAwareRepeatableJob("sendUnreadSummaryEmail", "unread-summary-email", {
		cron: "0 12 * * *",
		tz: "Asia/Tokyo",
	});

	systemQueue.add(
		"refreshStatsMvEmoji",
		{},
		{
			repeat: { cron: "17 * * * *" },
			removeOnComplete: true,
		},
	);

	systemQueue.add(
		"refreshStatsMvFederationAndEmojiStats",
		{},
		{
			repeat: { cron: "47 * * * *" },
			removeOnComplete: true,
		},
	);

	processSystemQueue(systemQueue, adaptiveQueueWrap);
}

export function destroy() {
	deliverQueue.once("cleaned", (jobs, status) => {
		deliverLogger.succ(`Cleaned ${jobs.length} ${status} jobs`);
	});
	deliverQueue.clean(0, "delayed");

	inboxQueue.once("cleaned", (jobs, status) => {
		inboxLogger.succ(`Cleaned ${jobs.length} ${status} jobs`);
	});
	inboxQueue.clean(0, "delayed");
}
