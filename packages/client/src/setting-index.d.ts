/**
 * @packageDocumentation
 *
 * ビルド時に作る「設定項目の一覧」（`vite.setting-index.ts` のプラグインが出す仮想モジュール）の型。
 *
 * @internal
 */
declare module "virtual:setting-index" {
	/** 一覧の 1 件 */
	export type SettingIndexEntry = {
		/** 設定項目のキー（`data-setting-key`） */
		key: string;
		/** 置き場所のページ（例：`/settings/privacy`） */
		page: string;
		/** 名前（言語のキー（`_wordMute.soft` のような入れ子も可）か、そのままの文字） */
		label: { key?: string; text?: string };
		/** 外側の設定項目のキー（外から順。畳まれたフォルダを開くのに使う） */
		parents?: string[];
	};

	const entries: SettingIndexEntry[];
	export default entries;
}
