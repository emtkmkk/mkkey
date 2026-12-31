/**
 * @packageDocumentation
 *
 * `signin-required`（未ログインの人にコンテンツの一覧を見せない設定）の単体テスト。
 *
 * @remarks
 * DB には接続せず、クエリに足される条件だけを確かめる。
 *
 * @internal
 */
process.env.NODE_ENV = "test";

import * as assert from "assert";
import {
	generateSigninRequiredNoteQuery,
	generateSigninRequiredQuery,
	isContentsHiddenFromGuest,
} from "../../src/server/api/common/signin-required.js";
import { canRequireSigninToViewContents } from "../../src/misc/semi-public.js";

/** 足された条件とパラメータを記録するだけの、クエリの代わり */
function createFakeQuery() {
	const wheres: string[] = [];
	const parameters: Record<string, unknown> = {};
	const query: any = {
		andWhere(where: string) {
			wheres.push(where);
			return query;
		},
		setParameter(key: string, value: unknown) {
			parameters[key] = value;
			return query;
		},
	};
	return { query, wheres, parameters };
}

const me = { id: "me" };

describe("signin-required", () => {
	describe("isContentsHiddenFromGuest", () => {
		it("正常系：未ログインで設定が ON の場合、true になる", () => {
			assert.strictEqual(
				isContentsHiddenFromGuest({ requireSigninToViewContents: true }, null),
				true,
			);
		});

		it("正常系：ログイン中の場合、設定が ON でも false になる", () => {
			assert.strictEqual(
				isContentsHiddenFromGuest({ requireSigninToViewContents: true }, me),
				false,
			);
		});

		it("正常系：設定が OFF の場合、未ログインでも false になる", () => {
			assert.strictEqual(
				isContentsHiddenFromGuest({ requireSigninToViewContents: false }, null),
				false,
			);
		});
	});

	describe("generateSigninRequiredQuery", () => {
		it("正常系：未ログインの場合、渡した別名の userId で除く条件が付く", () => {
			const { query, wheres } = createFakeQuery();
			generateSigninRequiredQuery(query, null, "page");
			assert.strictEqual(wheres.length, 1);
			assert.ok(wheres[0].startsWith("NOT EXISTS"));
			assert.ok(wheres[0].includes('"page"."userId"'));
		});

		it("正常系：ログイン中の場合、何も付かない", () => {
			const { query, wheres } = createFakeQuery();
			generateSigninRequiredQuery(query, me, "page");
			assert.deepStrictEqual(wheres, []);
		});
	});

	describe("generateSigninRequiredNoteQuery", () => {
		it("正常系：未ログインの場合、投稿者と RT 元の投稿者の両方で除く条件が付く", () => {
			const { query, wheres, parameters } = createFakeQuery();
			generateSigninRequiredNoteQuery(query, null);
			assert.strictEqual(wheres.length, 2);
			assert.ok(wheres[0].includes('"note"."userId"'));
			assert.ok(wheres[1].includes('"note"."renoteUserId"'));
			assert.deepStrictEqual(parameters, {});
		});

		it("正常系：残すユーザーを渡した場合、そのユーザーを除外の対象から外す", () => {
			const { query, wheres, parameters } = createFakeQuery();
			generateSigninRequiredNoteQuery(query, null, "owner");
			assert.ok(wheres.every((x) => x.includes(":signinRequiredExceptUserId")));
			assert.deepStrictEqual(parameters, {
				signinRequiredExceptUserId: "owner",
			});
		});

		it("正常系：ログイン中の場合、何も付かない", () => {
			const { query, wheres } = createFakeQuery();
			generateSigninRequiredNoteQuery(query, me, "owner");
			assert.deepStrictEqual(wheres, []);
		});
	});

	describe("canRequireSigninToViewContents", () => {
		it("正常系：管理人かモデレーターの場合だけ true になる", () => {
			const can = (isAdmin: boolean, isModerator: boolean) =>
				canRequireSigninToViewContents({ isAdmin, isModerator });
			assert.strictEqual(can(true, false), true);
			assert.strictEqual(can(false, true), true);
			assert.strictEqual(can(false, false), false);
		});
	});
});
