/**
 * @packageDocumentation
 *
 * 受け付けないメールアドレスのドメインの判定の単体テスト。
 *
 * @internal
 */

process.env.NODE_ENV = "test";

import * as assert from "assert";
import { isBlockedEmailDomain } from "../../src/misc/blocked-email-domain.js";

describe("isBlockedEmailDomain", () => {
	for (const email of [
		"a@ed.jp",
		"a@school.ed.jp",
		"a@mail.city.ed.jp",
		"A@School.ED.JP",
		" a@school.ed.jp ",
		"a@school.ed.jp.",
	]) {
		it(`異常系：「${email}」の場合、拒否する`, () => {
			assert.strictEqual(isBlockedEmailDomain(email), true);
		});
	}

	for (const email of [
		"a@example.com",
		"a@speed.jp",
		"a@ed.jp.example.com",
		"school.ed.jp@example.com",
		"a@example.ac.jp",
		"",
	]) {
		it(`境界値：「${email}」の場合、拒否しない`, () => {
			assert.strictEqual(isBlockedEmailDomain(email), false);
		});
	}
});
