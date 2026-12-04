/**
 * @packageDocumentation
 *
 * 登録申請の申請者向け API（アカウントなしで使う）。
 *
 * @remarks
 * - `/api/signup-request/show`: 申請の状況とやりとりを返す
 * - `/api/signup-request/reply`: 運営からのメッセージに返信する
 * - `/api/signup-request/withdraw`: 申請を取り下げる
 * - どれも本文の `key`（メールのリンクに入れた状況確認ページの鍵）で申請者本人と確かめる。
 * - 返信・取り下げは、同じ IP から 1 時間に 20 回まで（鍵の総当たりと連投を防ぐ）。
 *
 * @see {@link services/signup-request} 処理の本体
 * @internal
 */
import type Koa from "koa";
import { getIpHash } from "@/misc/get-ip-hash.js";
import { limiter } from "../limiter.js";
import {
	getSignupRequestByAccessKey,
	replySignupRequest,
	SignupRequestError,
	withdrawSignupRequest,
} from "@/services/signup-request.js";

/** 申請者向け API の送信回数の上限（同じ IP から 1 時間に） */
const APPLICANT_LIMIT = {
	key: "signup-request-applicant",
	duration: 60 * 60 * 1000,
	max: 20,
};

/**
 * 申請者向け API の共通処理（上限の確認と、エラーの返し方）。
 *
 * @param ctx - Koa コンテキスト
 * @param run - 本体。鍵を受け取って応答の本文を返す
 * @param limited - 送信回数の上限をかけるか
 * @returns なし
 * @internal
 */
async function handle(
	ctx: Koa.Context,
	run: (key: string, body: Record<string, unknown>) => Promise<unknown>,
	limited: boolean,
): Promise<void> {
	const body = (ctx.request.body ?? {}) as Record<string, unknown>;

	if (limited) {
		try {
			await limiter(APPLICANT_LIMIT, getIpHash(ctx.ip));
		} catch {
			ctx.status = 429;
			ctx.body = {
				error: {
					code: "RATE_LIMIT_EXCEEDED",
					message: "操作が多すぎます。しばらくしてからもう一度お試しください。",
					id: "signup-request",
				},
			};
			return;
		}
	}

	const key = body["key"];
	try {
		const res = await run(typeof key === "string" ? key : "", body);
		if (res === undefined) {
			ctx.status = 204;
		} else {
			ctx.body = res;
		}
	} catch (err) {
		if (err instanceof SignupRequestError) {
			ctx.status = 400;
			ctx.body = {
				error: { code: err.code, message: err.message, id: "signup-request" },
			};
			return;
		}
		throw err;
	}
}

/** 申請の状況とやりとりを返す */
export const show = (ctx: Koa.Context) =>
	handle(ctx, (key) => getSignupRequestByAccessKey(key), false);

/** 運営からのメッセージに返信する */
export const reply = (ctx: Koa.Context) =>
	handle(ctx, async (key, body) => {
		await replySignupRequest(key, body["text"]);
	}, true);

/** 申請を取り下げる */
export const withdraw = (ctx: Koa.Context) =>
	handle(ctx, async (key) => {
		await withdrawSignupRequest(key);
	}, true);
