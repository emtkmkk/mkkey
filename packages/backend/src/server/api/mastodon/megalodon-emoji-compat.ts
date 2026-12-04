/**
 * @packageDocumentation
 *
 * Mastodon 互換 API が使う megalodon に、Map 形式の絵文字一覧を渡せるようにする差し替え処理。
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
 * megalodon の変換関数を、Map 形式の `emojis` も読めるように包む。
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
			original(withArrayEmojis(src), ...rest);
		wrapped[WRAPPED] = true;
		converter![name] = wrapped;
	}
}

installMegalodonEmojiCompat();
