/**
 * @packageDocumentation
 *
 * 「未ログインの人にコンテンツの一覧を見せない」設定（`User.requireSigninToViewContents`）の判定。
 *
 * @remarks
 * - 止めるのは**一覧で取れる経路**（ユーザーページ・タイムライン・検索・返信の一覧など）だけ。
 *   URL や ID を指定して 1 件だけ開く経路（`notes/show`・`pages/show` など）は、設定に関係なく見せる。
 * - NB: {@link generateVisibilityQuery} には混ぜないこと。あちらは 1 件取得の `getNote` でも使われるため、
 *   混ぜると URL での直接アクセスまで見えなくなる。
 * - NOTE: 返信先・引用元として他の人の投稿に埋め込まれた分は隠さない。
 *   未ログインの人に見せる投稿の一覧を新しく作るときは、{@link generateSigninRequiredNoteQuery} も付けること。
 *
 * @see {@link User.requireSigninToViewContents}
 * @internal
 */
import type { ObjectLiteral, SelectQueryBuilder } from "typeorm";
import { In } from "typeorm";
import { Users } from "@/models/index.js";
import type { User } from "@/models/entities/user.js";

/** 閲覧者。未ログインは null / undefined */
type Viewer = { id: User["id"] } | null | undefined;

/**
 * 指定した列のユーザーが設定を ON にしているかを調べる SQL を作る
 *
 * @param userIdColumn - ユーザー ID の列（例: `"note"."userId"`）。外から来た値を渡さないこと
 * @returns EXISTS 式
 * @internal
 */
function signinRequiredExists(userIdColumn: string): string {
	return `EXISTS (SELECT 1 FROM "user" "signinRequiredUser" WHERE "signinRequiredUser"."id" = ${userIdColumn} AND "signinRequiredUser"."requireSigninToViewContents" = TRUE)`;
}

/**
 * 未ログインの人に、そのユーザーのコンテンツの一覧を見せないかを判定する
 *
 * @param user - コンテンツの持ち主
 * @param me - 閲覧者
 * @returns 見せないなら true
 * @internal
 */
export function isContentsHiddenFromGuest(
	user: Pick<User, "requireSigninToViewContents">,
	me: Viewer,
): boolean {
	return me == null && user.requireSigninToViewContents === true;
}

/**
 * 未ログインのとき、設定を ON にしている人のものをクエリの結果から除く
 *
 * @remarks
 * `userId` 列を持つ表（ページ・ギャラリー・クリップ・カテゴリなど）で使える。ログイン中は何もしない。
 *
 * @param q - 条件を足すクエリ
 * @param me - 閲覧者
 * @param alias - `userId` 列を持つ表の別名
 * @internal
 */
export function generateSigninRequiredQuery<T extends ObjectLiteral>(
	q: SelectQueryBuilder<T>,
	me: Viewer,
	alias: string,
): void {
	if (me != null) return;
	q.andWhere(`NOT ${signinRequiredExists(`"${alias}"."userId"`)}`);
}

/**
 * 未ログインのとき、設定を ON にしている人の投稿をクエリの結果から除く
 *
 * @remarks
 * 投稿そのものに加えて、その投稿を RT しただけの投稿（本文・添付・投票が無いもの）も除く。
 * 残すと、RT した人のページから中身がそのまま読めてしまうため。
 *
 * @param q - `note` を別名に持つクエリ
 * @param me - 閲覧者
 * @param exceptUserId - 除かずに残すユーザー（本人が公開したクリップの中の、本人の投稿など）
 * @internal
 */
export function generateSigninRequiredNoteQuery<T extends ObjectLiteral>(
	q: SelectQueryBuilder<T>,
	me: Viewer,
	exceptUserId?: User["id"],
): void {
	if (me != null) return;

	const hidden = (column: string): string =>
		exceptUserId == null
			? signinRequiredExists(column)
			: `(${column} <> :signinRequiredExceptUserId AND ${signinRequiredExists(column)})`;

	q.andWhere(`NOT ${hidden('"note"."userId"')}`);
	// 引用（本文・添付・投票がある）は、引用した人の投稿なので残す
	q.andWhere(
		`("note"."renoteId" IS NULL OR "note"."text" IS NOT NULL OR CARDINALITY("note"."fileIds") > 0 OR "note"."hasPoll" = TRUE OR NOT ${hidden(
			'"note"."renoteUserId"',
		)})`,
	);
	if (exceptUserId != null) {
		q.setParameter("signinRequiredExceptUserId", exceptUserId);
	}
}

/**
 * 未ログインのとき、設定を ON にしている人のものを取得済みの配列から除く
 *
 * @param items - `userId` を持つもの（投稿・クリップなど）の配列
 * @param me - 閲覧者
 * @returns 見せてよいものだけの配列（順番はそのまま）
 * @internal
 */
export async function filterSigninRequired<T extends { userId: User["id"] }>(
	items: T[],
	me: Viewer,
): Promise<T[]> {
	if (me != null || items.length === 0) return items;
	const hiddenUsers = await Users.find({
		where: {
			id: In([...new Set(items.map((item) => item.userId))]),
			requireSigninToViewContents: true,
		},
		select: ["id"],
	});
	const hiddenIds = new Set(hiddenUsers.map((user) => user.id));
	return items.filter((item) => !hiddenIds.has(item.userId));
}
