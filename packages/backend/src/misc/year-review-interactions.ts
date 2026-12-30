/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の「よく関わったユーザー」を決める計算。
 *
 * @remarks
 * DB に触れない計算だけを置く（テストから単体で呼べるようにするため）。
 *
 * @internal
 */

/** 相手ごとの件数 */
export type UserCount = { id: string; count: number };

/** 相手ごとの関わりの内訳。どちらも送った分と受け取った分の合計 */
export type UserInteraction = { id: string; replies: number; reactions: number };

/**
 * 返信とリアクションの件数を相手ごとにまとめ、合計の多い順に並べる。
 *
 * @remarks
 * 返信もリアクションも 1 回は 1 回として数える。合計が同じなら、手間のかかる返信が多い相手を先にする。
 *
 * @param replies - 返信の件数の一覧（送った分・受け取った分など。null は空とみなす）
 * @param reactions - リアクションの件数の一覧（同上）
 * @param limit - 返す人数
 * @returns 関わりの多い順の上位
 * @internal
 */
export function mergeInteractions(
	replies: (UserCount[] | null)[],
	reactions: (UserCount[] | null)[],
	limit: number,
): UserInteraction[] {
	const users = new Map<string, UserInteraction>();
	const add = (lists: (UserCount[] | null)[], key: "replies" | "reactions") => {
		for (const { id, count } of lists.flatMap((list) => list ?? [])) {
			const user = users.get(id) ?? { id, replies: 0, reactions: 0 };
			user[key] += count;
			users.set(id, user);
		}
	};
	add(replies, "replies");
	add(reactions, "reactions");
	return [...users.values()]
		.sort(
			(a, b) =>
				b.replies + b.reactions - (a.replies + a.reactions) ||
				b.replies - a.replies,
		)
		.slice(0, limit);
}
