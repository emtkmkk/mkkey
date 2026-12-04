/**
 * @packageDocumentation
 *
 * 確認メールのリンクが開かれたときの API（`/api/signup-pending`）。
 *
 * @remarks
 * - メール必須の登録（`status` が null の確認待ち）: アカウントを作ってログインさせる（従来どおり）。
 * - 承認制の登録申請（`status` が入っている）: アカウントは作らず、申請を審査待ちにする。
 *   応答は `{ signupRequest: { accessKey, username } }`。希望の ID がもう使えないときは
 *   `USERNAME_TAKEN` を返し、画面で別の ID（`username`）を入れてもう一度呼んでもらう。
 *
 * @see {@link services/signup-request} 登録申請の処理
 * @internal
 */
import type Koa from "koa";
import { Users, UserPendings, UserProfiles } from "@/models/index.js";
import type { ILocalUser } from "@/models/entities/user.js";
import { signup } from "../common/signup.js";
import signin from "../common/signin.js";
import {
	isUsernameReservedBySignupRequest,
	SignupRequestError,
	verifySignupRequest,
} from "@/services/signup-request.js";

export default async (ctx: Koa.Context) => {
	// koa の型では body が unknown のため、フォーム値として扱えるようにする
	const body = ctx.request.body as Record<string, string>;

	const code = body["code"];
	if (typeof code !== "string" || code === "") {
		ctx.status = 400;
		return;
	}

	const pendingUser = await UserPendings.findOneBy({ code });

	// #region 承認制の登録申請
	if (pendingUser?.status != null) {
		const newUsername = body["username"];
		if (newUsername != null && !Users.validateLocalUsername(newUsername)) {
			ctx.status = 400;
			ctx.body = {
				error: {
					code: "INVALID_USERNAME",
					message: "ID の形が正しくありません。",
					id: "signup-request",
				},
			};
			return;
		}
		try {
			const result = await verifySignupRequest(code, newUsername ?? undefined);
			ctx.body = { signupRequest: result };
		} catch (err) {
			if (err instanceof SignupRequestError) {
				ctx.status = 400;
				ctx.body = {
					error: {
						code: err.code,
						message: err.message,
						id: "signup-request",
						info: err.extra,
					},
				};
				return;
			}
			throw err;
		}
		return;
	}
	// #endregion

	try {
		if (pendingUser == null) throw new Error("NO_SUCH_PENDING_USER");

		// 登録申請で押さえられている ID には登録させない
		if (await isUsernameReservedBySignupRequest(pendingUser.username)) {
			throw new Error("USERNAME_RESERVED");
		}

		const { account } = await signup({
			username: pendingUser.username,
			passwordHash: pendingUser.password,
			inviteUserId: pendingUser.inviteUserId,
		});

		UserPendings.delete({
			id: pendingUser.id,
		});

		const profile = await UserProfiles.findOneByOrFail({ userId: account.id });

		await UserProfiles.update(
			{ userId: profile.userId },
			{
				email: pendingUser.email,
				emailVerified: true,
				emailVerifyCode: null,
			},
		);

		// signup はローカルユーザー（host: null）を作るので ILocalUser として扱う
		signin(ctx, account as ILocalUser);
	} catch (e) {
		// catch の変数は unknown。ctx.throw には従来どおりそのまま渡す（Error 以外でも挙動は変えない）
		ctx.throw(400, e as Error);
	}
};
