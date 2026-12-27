/**
 * @packageDocumentation
 *
 * デッキ UI のカラム構成と、その保存先（プロファイル）を管理する。
 *
 * @remarks
 * - カラムの構成と並びは、プロファイル名をキーにしてサーバーのレジストリへ保存する。
 * - どのプロファイルを使うかは、端末とアカウントの組ごとに保存する。
 * - 最初に使うプロファイルは、スマホとそれ以外で分ける（{@link initializeProfile}）。
 *
 * @internal
 */
import { throttle } from "throttle-debounce";
import { markRaw } from "vue";
import { notificationTypes } from "calckey-js";
import { Storage } from "../../pizzax";
import { i18n } from "@/i18n";
import { api } from "@/os";
import { deepClone } from "@/scripts/clone";
import { deviceKind } from "@/scripts/device-kind";
import { defaultStore } from "@/store";

type ColumnWidget = {
	name: string;
	id: string;
	data: Record<string, any>;
};

export type Column = {
	id: string;
	type:
		| "main"
		| "widgets"
		| "notifications"
		| "tl"
		| "antenna"
		| "list"
		| "mentions"
		| "direct";
	name: string | null;
	width: number;
	widgets?: ColumnWidget[];
	active?: boolean;
	flexible?: boolean;
	antennaId?: string;
	listId?: string;
	includingTypes?: typeof notificationTypes[number][];
	tl?: "home" | "local" | "social" | "global";
};

/** デスクトップとタブレットが最初に使うプロファイル名 @internal */
const DEFAULT_PROFILE = "default";

/**
 * スマホが最初に使うプロファイル名
 *
 * @remarks
 * NOTE: ユーザーが自分で作った "mobile" などと重ならないように、この名前にしている。
 * サーバーに保存されるキーなので、変えると既存のスマホの配置が読めなくなる。
 *
 * @internal
 */
const MOBILE_DEFAULT_PROFILE = "default-mobile";

/** これより画面の短い辺が長ければスマホとみなさない（px）。device-kind.ts の境界と同じ値 @internal */
const SMARTPHONE_MAX_SHORT_SIDE = 700;

/**
 * デッキの状態
 *
 * @remarks
 * `initialProfile` は、この端末の初期プロファイル。null は未決定を表す。
 * 一度決めたら変えない（画面の向きなどで判定が揺れ、配置が入れ替わるのを防ぐため）。
 *
 * @internal
 */
export const deckStore = markRaw(
	new Storage("deck", {
		profile: {
			where: "deviceAccount",
			default: DEFAULT_PROFILE,
		},
		initialProfile: {
			where: "deviceAccount",
			default: null as string | null,
		},
		columns: {
			where: "deviceAccount",
			default: [] as Column[],
		},
		layout: {
			where: "deviceAccount",
			default: [] as Column["id"][][],
		},
		columnAlign: {
			where: "deviceAccount",
			default: "left" as "left" | "right" | "center",
		},
		alwaysShowMainColumn: {
			where: "deviceAccount",
			default: true,
		},
		navWindow: {
			where: "deviceAccount",
			default: true,
		},
	}),
);

//#region 初期プロファイルの決定

/**
 * 初期プロファイルを分ける対象のスマホかどうかを判定する
 *
 * @remarks
 * `deviceKind` はウィンドウ幅も見るため、横向きのスマホを "tablet" と判定することがある。
 * 結果は端末に残り続けるので、ここでは向きに左右されない画面の短い辺でも確かめる。
 * NOTE: `deviceKind` は設定の読み込み前に決まることがあるため、手動の指定は store から直接読む。
 *
 * @returns スマホなら true
 * @internal
 */
function isSmartphoneDevice(): boolean {
	const overrided = defaultStore.state.overridedDeviceKind;
	if (overrided) return overrided === "smartphone";

	return (
		deviceKind === "smartphone" ||
		(deviceKind === "tablet" &&
			Math.min(window.screen.width, window.screen.height) <=
				SMARTPHONE_MAX_SHORT_SIDE)
	);
}

/**
 * この端末の初期プロファイルを、初回だけ決める
 *
 * @remarks
 * CHANGED: 以前は全端末が "default" から始まり、スマホでの変更が PC の配置にも入っていた。
 * すでに自分でプロファイルを選んでいる端末では、選択中のものを変えない。
 * 決定後にスマホで "default" を選び直した場合も、その選択を尊重する。
 *
 * @internal
 */
async function initializeProfile(): Promise<void> {
	// 保存済みの値を読み終える前に判定すると、選択中のプロファイルを見落とす
	await Promise.all([deckStore.ready, defaultStore.ready]);
	if (deckStore.state.initialProfile != null) return;

	const initialProfile = isSmartphoneDevice()
		? MOBILE_DEFAULT_PROFILE
		: DEFAULT_PROFILE;
	if (deckStore.state.profile === DEFAULT_PROFILE) {
		deckStore.set("profile", initialProfile);
	}
	deckStore.set("initialProfile", initialProfile);
}

/**
 * この端末の初期プロファイル名を返す
 *
 * @returns 初期プロファイル名。未決定なら "default"
 * @internal
 */
export function getInitialProfile(): string {
	return deckStore.state.initialProfile ?? DEFAULT_PROFILE;
}

/**
 * 端末の種類ごとの初期プロファイルかどうかを返す
 *
 * @remarks
 * 初期プロファイルは同じ種類の端末で共有するため、名前の変更と削除をさせない判定に使う。
 *
 * @param profile - 調べるプロファイル名
 * @returns 初期プロファイルなら true
 * @internal
 */
export function isInitialProfile(profile: string): boolean {
	return profile === DEFAULT_PROFILE || profile === MOBILE_DEFAULT_PROFILE;
}

//#endregion

//#region プロファイルの読み書き

/** サーバーに保存するプロファイルの中身 @internal */
type DeckProfile = {
	columns: Column[];
	layout: Column["id"][][];
};

/**
 * サーバーからプロファイルを取得する
 *
 * @param key - プロファイル名
 * @returns プロファイルの中身。まだ保存されていなければ null
 * @throws 未保存以外の API エラーや通信エラー
 * @internal
 */
async function fetchProfile(key: string): Promise<DeckProfile | null> {
	try {
		// NOTE: 新しいプロファイルはまだ保存されていないため NO_SUCH_KEY が返るのが正常。トーストは出さない
		return await api(
			"i/registry/get",
			{
				scope: ["client", "deck", "profiles"],
				key,
			},
			undefined,
			["NO_SUCH_KEY"],
		);
	} catch (err) {
		if (err.code === "NO_SUCH_KEY") return null;
		throw err;
	}
}

/**
 * 選択中のプロファイルを読み込み、画面へ反映する
 *
 * @remarks
 * スマホ用の初期プロファイルが未保存なら、"default" の内容をコピーして作る。
 * コピー元の取得に失敗したときは何も保存せず、次に開いたときにやり直す。
 *
 * @throws 未保存以外の API エラーや通信エラー
 * @internal
 */
export const loadDeck = async () => {
	await initializeProfile();

	const profile = deckStore.state.profile;
	let deck = await fetchProfile(profile);

	if (deck == null && profile === MOBILE_DEFAULT_PROFILE) {
		deck = await fetchProfile(DEFAULT_PROFILE);
		if (deck != null) {
			await api("i/registry/set", {
				scope: ["client", "deck", "profiles"],
				key: MOBILE_DEFAULT_PROFILE,
				value: { columns: deck.columns, layout: deck.layout },
			});
		}
	}

	if (deck == null) {
		// 後方互換性のため、初期プロファイルでは端末に残っている配置を保存する
		if (isInitialProfile(profile)) {
			saveDeck();
			return;
		}

		deckStore.set("columns", []);
		deckStore.set("layout", []);
		return;
	}

	deckStore.set("columns", deck.columns);
	deckStore.set("layout", deck.layout);
};

// TODO: deckがloadされていない状態でsaveすると意図せず上書きが発生するので対策する
export const saveDeck = throttle(1000, () => {
	api("i/registry/set", {
		scope: ["client", "deck", "profiles"],
		key: deckStore.state.profile,
		value: {
			columns: deckStore.reactiveState.columns.value,
			layout: deckStore.reactiveState.layout.value,
		},
	});
});

export async function getProfiles(): Promise<string[]> {
	return await api("i/registry/keys", {
		scope: ["client", "deck", "profiles"],
	});
}

export async function deleteProfile(key: string): Promise<any> {
	return await api("i/registry/remove", {
		scope: ["client", "deck", "profiles"],
		key: key,
	});
}

export async function renameProfile(oldKey: string, newKey: string) {
	if (oldKey === newKey) return;

	await api("i/registry/set", {
		scope: ["client", "deck", "profiles"],
		key: newKey,
		value: { columns: deckStore.state.columns, layout: deckStore.state.layout },
	});
	deckStore.set("profile", newKey);
	saveDeck();

	deleteProfile(oldKey);
}

//#endregion

export function addColumn(column: Column) {
	if (column.name === undefined) column.name = null;
	deckStore.push("columns", column);
	deckStore.push("layout", [column.id]);
	saveDeck();
}

export function removeColumn(id: Column["id"]) {
	deckStore.set(
		"columns",
		deckStore.state.columns.filter((c) => c.id !== id),
	);
	deckStore.set(
		"layout",
		deckStore.state.layout
			.map((ids) => ids.filter((_id) => _id !== id))
			.filter((ids) => ids.length > 0),
	);
	saveDeck();
}

export function swapColumn(a: Column["id"], b: Column["id"]) {
	const aX = deckStore.state.layout.findIndex((ids) => ids.indexOf(a) !== -1);
	const aY = deckStore.state.layout[aX].findIndex((id) => id === a);
	const bX = deckStore.state.layout.findIndex((ids) => ids.indexOf(b) !== -1);
	const bY = deckStore.state.layout[bX].findIndex((id) => id === b);
	const layout = deepClone(deckStore.state.layout);
	layout[aX][aY] = b;
	layout[bX][bY] = a;
	deckStore.set("layout", layout);
	saveDeck();
}

export function swapLeftColumn(id: Column["id"]) {
	const layout = deepClone(deckStore.state.layout);
	deckStore.state.layout.some((ids, i) => {
		if (ids.includes(id)) {
			const left = deckStore.state.layout[i - 1];
			if (left) {
				layout[i - 1] = deckStore.state.layout[i];
				layout[i] = left;
				deckStore.set("layout", layout);
			}
			return true;
		}
	});
	saveDeck();
}

export function swapRightColumn(id: Column["id"]) {
	const layout = deepClone(deckStore.state.layout);
	deckStore.state.layout.some((ids, i) => {
		if (ids.includes(id)) {
			const right = deckStore.state.layout[i + 1];
			if (right) {
				layout[i + 1] = deckStore.state.layout[i];
				layout[i] = right;
				deckStore.set("layout", layout);
			}
			return true;
		}
	});
	saveDeck();
}

export function swapUpColumn(id: Column["id"]) {
	const layout = deepClone(deckStore.state.layout);
	const idsIndex = deckStore.state.layout.findIndex((ids) => ids.includes(id));
	const ids = deepClone(deckStore.state.layout[idsIndex]);
	ids.some((x, i) => {
		if (x === id) {
			const up = ids[i - 1];
			if (up) {
				ids[i - 1] = id;
				ids[i] = up;

				layout[idsIndex] = ids;
				deckStore.set("layout", layout);
			}
			return true;
		}
	});
	saveDeck();
}

export function swapDownColumn(id: Column["id"]) {
	const layout = deepClone(deckStore.state.layout);
	const idsIndex = deckStore.state.layout.findIndex((ids) => ids.includes(id));
	const ids = deepClone(deckStore.state.layout[idsIndex]);
	ids.some((x, i) => {
		if (x === id) {
			const down = ids[i + 1];
			if (down) {
				ids[i + 1] = id;
				ids[i] = down;

				layout[idsIndex] = ids;
				deckStore.set("layout", layout);
			}
			return true;
		}
	});
	saveDeck();
}

export function stackLeftColumn(id: Column["id"]) {
	let layout = deepClone(deckStore.state.layout);
	const i = deckStore.state.layout.findIndex((ids) => ids.includes(id));
	layout = layout.map((ids) => ids.filter((_id) => _id !== id));
	layout[i - 1].push(id);
	layout = layout.filter((ids) => ids.length > 0);
	deckStore.set("layout", layout);
	saveDeck();
}

export function popRightColumn(id: Column["id"]) {
	let layout = deepClone(deckStore.state.layout);
	const i = deckStore.state.layout.findIndex((ids) => ids.includes(id));
	const affected = layout[i];
	layout = layout.map((ids) => ids.filter((_id) => _id !== id));
	layout.splice(i + 1, 0, [id]);
	layout = layout.filter((ids) => ids.length > 0);
	deckStore.set("layout", layout);

	const columns = deepClone(deckStore.state.columns);
	for (const column of columns) {
		if (affected.includes(column.id)) {
			column.active = true;
		}
	}
	deckStore.set("columns", columns);

	saveDeck();
}

export function addColumnWidget(id: Column["id"], widget: ColumnWidget) {
	const columns = deepClone(deckStore.state.columns);
	const columnIndex = deckStore.state.columns.findIndex((c) => c.id === id);
	const column = deepClone(deckStore.state.columns[columnIndex]);
	if (column == null) return;
	if (column.widgets == null) column.widgets = [];
	column.widgets.unshift(widget);
	columns[columnIndex] = column;
	deckStore.set("columns", columns);
	saveDeck();
}

export function removeColumnWidget(id: Column["id"], widget: ColumnWidget) {
	const columns = deepClone(deckStore.state.columns);
	const columnIndex = deckStore.state.columns.findIndex((c) => c.id === id);
	const column = deepClone(deckStore.state.columns[columnIndex]);
	if (column == null) return;
	column.widgets = column.widgets.filter((w) => w.id !== widget.id);
	columns[columnIndex] = column;
	deckStore.set("columns", columns);
	saveDeck();
}

export function setColumnWidgets(id: Column["id"], widgets: ColumnWidget[]) {
	const columns = deepClone(deckStore.state.columns);
	const columnIndex = deckStore.state.columns.findIndex((c) => c.id === id);
	const column = deepClone(deckStore.state.columns[columnIndex]);
	if (column == null) return;
	column.widgets = widgets;
	columns[columnIndex] = column;
	deckStore.set("columns", columns);
	saveDeck();
}

export function updateColumnWidget(
	id: Column["id"],
	widgetId: string,
	widgetData: any,
) {
	const columns = deepClone(deckStore.state.columns);
	const columnIndex = deckStore.state.columns.findIndex((c) => c.id === id);
	const column = deepClone(deckStore.state.columns[columnIndex]);
	if (column == null) return;
	column.widgets = column.widgets.map((w) =>
		w.id === widgetId
			? {
					...w,
					data: widgetData,
			  }
			: w,
	);
	columns[columnIndex] = column;
	deckStore.set("columns", columns);
	saveDeck();
}

export function updateColumn(id: Column["id"], column: Partial<Column>) {
	const columns = deepClone(deckStore.state.columns);
	const columnIndex = deckStore.state.columns.findIndex((c) => c.id === id);
	const currentColumn = deepClone(deckStore.state.columns[columnIndex]);
	if (currentColumn == null) return;
	for (const [k, v] of Object.entries(column)) {
		currentColumn[k] = v;
	}
	columns[columnIndex] = currentColumn;
	deckStore.set("columns", columns);
	saveDeck();
}
