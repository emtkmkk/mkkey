/**
 * @packageDocumentation
 *
 * 登録申請の審査 API で、処理の本体が投げたエラーを API のエラーに変える。
 *
 * @remarks
 * services/signup-request の {@link SignupRequestError} は、画面にそのまま出せる日本語を持っているので、
 * そのまま ApiError にして返す。ほかのエラーは投げ直す（サーバーのエラーとして扱う）。
 *
 * @internal
 */
import { ApiError } from "../../../error.js";
import { SignupRequestError } from "@/services/signup-request.js";

/** 審査 API のエラーの ID（エラーの種類は code で見分ける） */
const SIGNUP_REQUEST_ERROR_ID = "0b7c3e9a-4d21-4f8e-9a65-c1d2e3f4a5b6";

/**
 * 処理の本体を実行し、{@link SignupRequestError} を ApiError に変える。
 *
 * @param run - 処理の本体
 * @returns 本体の戻り値
 * @throws ApiError 本体が SignupRequestError を投げたとき
 * @internal
 */
export async function withSignupRequestErrors<T>(
	run: () => Promise<T>,
): Promise<T> {
	try {
		return await run();
	} catch (err) {
		if (err instanceof SignupRequestError) {
			throw new ApiError({
				message: err.message,
				code: err.code,
				id: SIGNUP_REQUEST_ERROR_ID,
			});
		}
		throw err;
	}
}
