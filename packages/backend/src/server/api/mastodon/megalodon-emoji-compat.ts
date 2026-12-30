/**
 * @packageDocumentation
 *
 * Mastodon 互換 API が使う megalodon の変換関数を補正する差し替え処理。
 * Map 形式の絵文字一覧を渡せるようにし、引用の連鎖で変換回数が膨れ上がるのを防ぐ。
 *
 * @remarks
 * - Mastodon 互換 API は、megalodon（@calckey/megalodon 5.2.0）の Misskey 用クライアントで自分自身の API を呼び、
 *   その応答を Mastodon の形に直している。
 * - megalodon はノートとユーザーの `emojis` を `n.emojis.map(...)` のように配列として読む。
 *   API の `emojis` を Misskey と同じ Map 形式（名前→URL）に変えたため、そのままだと変換で例外になり、
 *   Mastodon 用アプリでタイムラインなどが読めなくなる。
 * - megalodon の変換関数（`Converter.user` / `Converter.userDetail` / `Converter.note`）を包み、
 *   受け取ったデータの `emojis` を配列に戻してから元の関数に渡す。megalodon は内部でもこれらを
 *   `Converter.note(...)` のように名前で呼ぶので、入れ子のリノートや通知の中のノートにも効く。
 * - megalodon の `Converter.note` は、引用投稿の引用元を `reblog` と `quote` のために 2 回再帰変換する。
 *   引用が n 段つながると変換は約 2^n 回になり、20 段で web ワーカーがメモリ不足で落ちた（2026-12）。
 *   そのため引用元の変換はこちらで行い、段数に比例する回数に抑える（{@link convertNoteLinearly}）。
 *
 * HACK: 依存パッケージの中身に手を入れている。pnpm patch で直すのが本来だが、本番のデプロイ手順
 *   （mkkey.sh）は `pnpm install` を実行しないため、パッチが反映されない。megalodon を更新・置き換えるときは、
 *   変換関数の名前と、`emojis` の読み方が変わっていないかを確認すること。
 * WARNING: 変換関数が見つからないとき（megalodon の中身が変わったとき）は差し替えをせず警告を出すだけにしている。
 *   その場合 Mastodon 互換 API で絵文字付きの投稿やユーザーを返すと例外になるので、警告が出たらこのファイルを直す。
 *
 * @internal
 */
// NB: パッケージの "exports" が無いので、内部のファイルを直接読める。default が MisskeyAPI の名前空間
import misskeyApiModule from "@calckey/megalodon/lib/src/misskey/api_client.js";
import { toEmojiEntries } from "@/misc/emoji-url-map.js";
import { mastodonLogger } from "../logger.js";

/** 包む対象の変換関数の名前。どれも第 1 引数のユーザー・ノートの `emojis` を配列として読む */
const CONVERTER_NAMES = ["user", "userDetail", "note"] as const;

/** 2 回包まないための印 */
const WRAPPED = Symbol("mkkeyEmojiCompatWrapped");

type ConverterFn = ((src: unknown, ...rest: unknown[]) => unknown) & {
	[WRAPPED]?: true;
};

/**
 * ユーザーやノートの `emojis` を megalodon が読める配列に直した浅いコピーを返す。
 *
 * @param src - API から届いたユーザーまたはノート
 * @returns `emojis` を `[{ name, url }]` にしたもの（`emojis` が無ければ元のまま）
 */
function withArrayEmojis(src: unknown): unknown {
	if (src == null || typeof src !== "object") return src;
	const emojis = (src as { emojis?: unknown }).emojis;
	if (emojis == null || Array.isArray(emojis)) return src;
	return { ...(src as object), emojis: toEmojiEntries(emojis) };
}

/**
 * 引用の連鎖があっても、変換回数が段数に比例するようにノートを変換する。
 *
 * @remarks
 * - `reblog` には、これまでどおり引用元の連鎖をすべて入れる。
 * - CHANGED: `quote` に入れる引用元は 1 段だけにし、その先の `reblog` / `quote` は null にする。
 * - NB: `reblog` の変換結果を `quote` に使い回さないこと。JSON にするときに同じ枝が段ごとに 2 回書き出され、
 *   結局 2^n に膨れる。後段の `convertStatus` が `reblog` の id を直接書き換えるため、共有すると `quote` も変わる。
 *
 * @param original - megalodon 本来の `Converter.note`
 * @param src - API から届いたノート（`emojis` は配列に直してあること）
 * @param rest - `Converter.note` の残りの引数（host）
 * @returns Mastodon 形式の投稿
 */
function convertNoteLinearly(
	original: ConverterFn,
	src: unknown,
	rest: unknown[],
): unknown {
	const note = src as { text?: string | null; renote?: object | null } | null;
	if (!note?.renote) return original(src, ...rest);

	const convertOne = (target: object) =>
		original(withArrayEmojis({ ...target, renote: null }), ...rest) as object;

	return {
		// 引用元を外して渡し、megalodon 側の 2 重の再帰を起こさせない
		...convertOne(note),
		reblog: convertNoteLinearly(original, withArrayEmojis(note.renote), rest),
		// 本文があるときだけ引用とみなすのは megalodon と同じ条件
		quote: note.text ? convertOne(note.renote) : null,
	};
}

/**
 * megalodon の変換関数を、Map 形式の `emojis` も読めるように包む。
 * `note` については、引用の連鎖で変換回数が膨れ上がらないようにもする。
 *
 * @remarks
 * モジュールを読み込んだときに 1 度だけ実行される。何度呼んでも 2 回は包まない。
 *
 * @returns なし
 * @internal
 */
export function installMegalodonEmojiCompat(): void {
	const mod = misskeyApiModule as unknown as {
		Converter?: Record<string, ConverterFn>;
		default?: { Converter?: Record<string, ConverterFn> };
	};
	// ESM から CJS を読むと、環境によって default が 1 段増えるので両方見る
	const converter = mod.Converter ?? mod.default?.Converter;

	for (const name of CONVERTER_NAMES) {
		const original = converter?.[name];
		if (typeof original !== "function") {
			mastodonLogger.warn(
				`megalodon の Converter.${name} が見つからないため、絵文字の Map 形式に対応できません`,
			);
			continue;
		}
		if (original[WRAPPED]) continue;

		const wrapped: ConverterFn = (src, ...rest) =>
			name === "note"
				? convertNoteLinearly(original, withArrayEmojis(src), rest)
				: original(withArrayEmojis(src), ...rest);
		wrapped[WRAPPED] = true;
		converter![name] = wrapped;
	}
}

installMegalodonEmojiCompat();
