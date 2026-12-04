/**
 * @packageDocumentation
 *
 * API サーバ。ルーティング・認証・Mastodon 互換・サインアップ/サインイン等を組み立てる。
 *
 * @remarks
 * - **役割**: Koa アプリを組み立て、`/api/*` のルーティング・endpoints/compatibility のハンドラ・private の signup/signin/verify-email 等を登録する。
 * - メインサーバ（server/index）から mount されて利用される。
 *
 * @see {@link endpoints} エンドポイント一覧
 * @see {@link api-handler} リクエスト処理
 * @internal
 */
import Koa from "koa";
import Router from "@koa/router";
import multer from "@koa/multer";
import bodyParser from "koa-bodyparser";
import cors from "@koa/cors";
import {
	apiMastodonCompatible,
	getClient,
} from "./mastodon/ApiMastodonCompatibleService.js";
import { Instances, AccessTokens, Users } from "@/models/index.js";
import config from "@/config/index.js";
import fs from "fs";
import endpoints from "./endpoints.js";
import compatibility from "./compatibility.js";
import handler from "./api-handler.js";
import signup from "./private/signup.js";
import signin from "./private/signin.js";
import signinPasskeyChallenge from "./private/signin-passkey-challenge.js";
import signupPending from "./private/signup-pending.js";
import * as signupRequest from "./private/signup-request.js";
import verifyEmail from "./private/verify-email.js";
import unsubscribeEmail from "./private/unsubscribe-email.js";
import discord from "./service/discord.js";
import github from "./service/github.js";
import google from "./service/google.js";
import twitter from "./service/twitter.js";
import swarm from "./service/swarm.js";
import { koaBody } from "koa-body";
import {
	convertId,
	IdConvertType as IdType,
} from "../../../native-utils/built/index.js";
import { convertAttachment } from "./mastodon/converters.js";
import { v4 as uuid } from "uuid";
import { apiLogger } from "./logger.js";

// re-export native rust id conversion (function and enum)
export { IdType, convertId };

// アプリ初期化
const app = new Koa();

app.use(
	cors({
		origin: "*",
	}),
);

// キャッシュなし
app.use(async (ctx, next) => {
	ctx.set("Cache-Control", "private, max-age=0, must-revalidate");
	await next();
});

// ルーター初期化
const router = new Router();
const mastoRouter = new Router();
const mastoFileRouter = new Router();
const errorRouter = new Router();

// multer インスタンス初期化
const upload = multer({
	storage: multer.diskStorage({}),
	limits: {
		fileSize: config.maxFileSize || 262144000,
		files: 1,
	},
});

router.use(
	bodyParser({
		// リクエストが multipart/form-data でない限りはJSONだと見なす
		detectJSON: (ctx) =>
			!(
				ctx.is("multipart/form-data") ||
				ctx.is("application/x-www-form-urlencoded")
			),
	}),
);

mastoRouter.use(
	koaBody({
		multipart: true,
		urlencoded: true,
	}),
);

mastoFileRouter.post("/v1/media", upload.single("file"), async (ctx) => {
	const BASE_URL = `${ctx.protocol}://${ctx.hostname}`;
	// body は unknown 型なので、トークン欄だけを読む形で扱う
	const body = ctx.request.body as { i?: string } | undefined;
	const accessTokens = body?.i?.trim() || ctx.headers.authorization;
	const client = getClient(BASE_URL, accessTokens);
	try {
		let multipartData = await ctx.file;
		if (!multipartData) {
			ctx.body = { error: "No image" };
			ctx.status = 401;
			return;
		}
		const data = await client.uploadMedia(multipartData);
		ctx.body = convertAttachment(data.data as Entity.Attachment);
	} catch (e: any) {
		apiLogger.error("media upload failed", { e, response: e.response?.data });
		ctx.status = 401;
		ctx.body = e.response.data;
	}
});
mastoFileRouter.post("/v2/media", upload.single("file"), async (ctx) => {
	const BASE_URL = `${ctx.protocol}://${ctx.hostname}`;
	// body は unknown 型なので、トークン欄だけを読む形で扱う
	const body = ctx.request.body as { i?: string } | undefined;
	const accessTokens = body?.i?.trim() || ctx.headers.authorization;
	const client = getClient(BASE_URL, accessTokens);
	try {
		let multipartData = await ctx.file;
		if (!multipartData) {
			ctx.body = { error: "No image" };
			ctx.status = 401;
			return;
		}
		const data = await client.uploadMedia(multipartData);
		ctx.body = convertAttachment(data.data as Entity.Attachment);
	} catch (e: any) {
		apiLogger.error("media upload failed", { e, response: e.response?.data });
		ctx.status = 401;
		ctx.body = e.response.data;
	}
});

mastoRouter.use(async (ctx, next) => {
	if (ctx.request.query) {
		if (!ctx.request.body || Object.keys(ctx.request.body).length === 0) {
			ctx.request.body = ctx.request.query;
		} else {
			ctx.request.body = { ...ctx.request.body, ...ctx.request.query };
		}
	}
	await next();
});

apiMastodonCompatible(mastoRouter);

const uploadFile = (fileSizeLimit?: number) => {
	const receiveFile = multer({
		storage: multer.diskStorage({}),
		limits: {
			fileSize: fileSizeLimit ?? config.maxFileSize ?? 262144000,
			files: 1,
		},
	}).any();

	return async (ctx: Koa.Context, next: Koa.Next) => {
		/**
		 * 受信済みファイルの一覧を返す。
		 * `.any()` で受けているので配列になる（fieldname 別のオブジェクト形式にはならない）ため、
		 * 型定義上の合併型から配列側に絞って扱う。
		 */
		const receivedFiles = () => ctx.files as multer.File[] | undefined;
		/** 認証・検証で API 本体まで到達しなかった場合も受信済み一時ファイルを残さない。 */
		const cleanupReceivedFiles = () => {
			for (const file of receivedFiles() ?? []) {
				if (file?.path) fs.unlink(file.path, () => {});
			}
		};

		if (
			ctx.req.headers["content-disposition"] &&
			!ctx.req.headers["content-disposition"].includes("filename")
		) {
			const newHeaders = {
				...ctx.req.headers,
				"content-disposition": `${
					ctx.req.headers["content-disposition"]
				}; filename="${uuid()}"`,
			};
			ctx.request.headers = newHeaders;
			ctx.req.headers = newHeaders;
		}
		try {
			await new Promise((resolve, reject) => {
				// @koa/multer は受信完了後に next() を引数なしで呼ぶ（エラー時は自身の Promise を reject する）。
				// Koa.Next の型（引数なし・Promise を返す）に合わせ、err は省略可能にしておく
				receiveFile(ctx, async (err?: unknown) => {
					if (err) return reject(err);
					resolve("");
				});
			});

			const files = receivedFiles();
			if (files && files.length === 1) {
				apiLogger.debug(`${files.length} Files Found.`);
				ctx.file = files[0];
			} else {
				apiLogger.debug(`${files?.length ?? 0} Files Found.`);
			}

			await next();
		} finally {
			cleanupReceivedFiles();
		}
	};
};

/**
 * エンドポイントハンドラを登録
 */
for (const endpoint of [...endpoints, ...compatibility]) {
	if (endpoint.meta.requireFile) {
		router.post(
			`/${endpoint.name}`,
			uploadFile(endpoint.meta.fileSizeLimit),
			handler.bind(null, endpoint),
		);
	} else {
		// 後方互換性のため
		if (endpoint.name.includes("-")) {
			router.post(
				`/${endpoint.name.replace(/-/g, "_")}`,
				handler.bind(null, endpoint),
			);

			if (endpoint.meta.allowGet) {
				router.get(
					`/${endpoint.name.replace(/-/g, "_")}`,
					handler.bind(null, endpoint),
				);
			} else {
				router.get(`/${endpoint.name.replace(/-/g, "_")}`, async (ctx) => {
					ctx.status = 405;
				});
			}
		}

		router.post(`/${endpoint.name}`, handler.bind(null, endpoint));

		if (endpoint.meta.allowGet) {
			router.get(`/${endpoint.name}`, handler.bind(null, endpoint));
		} else {
			router.get(`/${endpoint.name}`, async (ctx) => {
				ctx.status = 405;
			});
		}
	}
}

router.post("/signup", signup);
router.post("/signin", signin);
router.post("/signin/passkey-challenge", signinPasskeyChallenge);
router.post("/signup-pending", signupPending);
// 登録申請の申請者向け（アカウントなしで、メールのリンクの鍵で使う）
router.post("/signup-request/show", signupRequest.show);
router.post("/signup-request/reply", signupRequest.reply);
router.post("/signup-request/withdraw", signupRequest.withdraw);
router.post("/verify-email", verifyEmail);
router.post("/unsubscribe-email", unsubscribeEmail);

router.use(discord.routes());
router.use(github.routes());
router.use(google.routes());
router.use(twitter.routes());
router.use(swarm.routes());

router.get("/v1/instance/peers", async (ctx) => {
	const instances = await Instances.find({
		select: ["host"],
		where: {
			isSuspended: false,
		},
	});

	ctx.body = instances.map((instance) => instance.host);
});

router.post("/miauth/:session/check", async (ctx) => {
	const token = await AccessTokens.findOneBy({
		session: ctx.params.session,
	});

	if (token?.session != null && !token.fetched) {
		AccessTokens.update(token.id, {
			fetched: true,
		});

		ctx.body = {
			ok: true,
			token: token.token,
			user: await Users.pack(token.userId, null, { detail: true }),
		};
	} else {
		ctx.body = {
			ok: false,
		};
	}
});

// 未知の API には 404 を返す
errorRouter.all("(.*)", async (ctx) => {
	ctx.status = 404;
});

// ルーター登録
app.use(mastoFileRouter.routes());
app.use(mastoRouter.routes());
app.use(mastoRouter.allowedMethods());
app.use(router.routes());
app.use(errorRouter.routes());

export default app;
