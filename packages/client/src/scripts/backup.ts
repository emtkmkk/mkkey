/**
 * @packageDocumentation
 *
 * 設定のバックアップ（プロファイル）の保存・自動保存・適用
 *
 * @remarks
 * バックアップはサーバーのレジストリ（スコープ `clientPreferencesProfiles`）に、アカウントごとに保存する。
 * 中身は主に「端末の設定」で、保存先は次の 2 種類に分かれる。
 * - 端末共通（`device`・`ColdDeviceStorage`・localStorage のフォントサイズや壁紙）: このブラウザの全アカウントで共通
 * - この端末の、このアカウント専用（`deviceAccount`）: アカウント ID ごとに分かれている
 *
 * NB: 端末共通の設定はアカウントで分かれていないので、適用すると別のアカウントの見た目も変わる。
 * そのため適用時に範囲を選んでもらう（{@link applyProfile}）。
 *
 * @internal
 */

import { v4 as uuid } from "uuid";
import * as os from "@/os";
import { ColdDeviceStorage, defaultStore } from "@/store";
import { unisonReload } from "@/scripts/unison-reload";
import { i18n } from "@/i18n";
import { version, host } from "@/config";
import { $i, getAccounts } from "@/account";
import { get } from "@/scripts/idb-proxy";
const { t, ts } = i18n;

type Profile = {
	name: string;
	createdAt: string;
	updatedAt: string | null;
	misskeyVersion: string;
	host: string;
	kind?: "auto" | "manual";
	uaClass?: "mobile" | "desktop";
	clientId?: string;
	settings: {
		hot: Record<keyof typeof defaultStore.def, unknown>;
		cold: Record<keyof typeof ColdDeviceStorage.default, unknown>;
		fontSize: string | null;
		avatarSize: string | null;
		useSystemFont: "t" | null;
		wallpaper: string | null;
		wallpapers: string | null;
		wallpaperEntries: string | null;
	};
};

const scope = ["clientPreferencesProfiles"];
const autoSaveClientIdStorageKey = "autoSaveClientId";
const autoSaveMaxPerUaClass = 5;

function getAutoSaveDeviceName(): string | null {
	const configured = defaultStore.state.autoSaveDeviceName;
	if (typeof configured !== "string") return null;

	const normalized = configured.trim();
	if (!normalized) return null;

	return normalized;
}

function getDateValue(value: string | null | undefined): number {
	if (!value) return Number.NEGATIVE_INFINITY;
	const parsed = Date.parse(value);
	if (Number.isNaN(parsed)) return Number.NEGATIVE_INFINITY;
	return parsed;
}

export function getCurrentUaClass(): "mobile" | "desktop" {
	return /mobile|iphone|android/.test(navigator.userAgent.toLowerCase())
		? "mobile"
		: "desktop";
}

function getAutoSaveClientId(): string {
	const saved = localStorage.getItem(autoSaveClientIdStorageKey);
	if (saved) return saved;

	const created = uuid();
	localStorage.setItem(autoSaveClientIdStorageKey, created);
	return created;
}

export function getProfileUaClass(profile: Profile): "mobile" | "desktop" | null {
	if (profile.uaClass === "mobile" || profile.uaClass === "desktop") {
		return profile.uaClass;
	}

	if (profile.name.startsWith("AutoSave: mobile")) {
		return "mobile";
	}

	if (profile.name.startsWith("AutoSave: desktop")) {
		return "desktop";
	}

	return null;
}

export function isAutoProfile(profile: Profile): boolean {
	if (profile.kind === "auto") return true;
	return profile.name.startsWith("AutoSave: mobile") || profile.name.startsWith("AutoSave: desktop");
}

function sortByUpdatedAtDesc(
	a: [string, Profile],
	b: [string, Profile],
): number {
	const aTime = getDateValue(a[1].updatedAt ?? a[1].createdAt);
	const bTime = getDateValue(b[1].updatedAt ?? b[1].createdAt);

	if (aTime === bTime) {
		return a[0].localeCompare(b[0]);
	}

	return bTime - aTime;
}

async function cleanupOldAutoSaves(
	profiles: Record<string, Profile>,
	uaClass: "mobile" | "desktop",
): Promise<void> {
	const autoProfiles = Object.entries(profiles)
		.filter(([, value]) => isAutoProfile(value))
		.filter(([, value]) => getProfileUaClass(value) === uaClass)
		.sort(sortByUpdatedAtDesc);

	const removeTargets = autoProfiles.slice(autoSaveMaxPerUaClass);
	for (const [key] of removeTargets) {
		await os.api("i/registry/remove", {
			scope,
			key,
		});
	}
}

export async function autoSave(blockUpdate = false): Promise<void> {
	const profiles = (await os.api("i/registry/get-all", { scope })) || {};

	if (!profiles) return;

	const uaClass = getCurrentUaClass();
	const deviceName = getAutoSaveDeviceName();
	const clientId = getAutoSaveClientId();
	const clientIdShort = clientId.slice(0, 8);
	const name: Profile["name"] = deviceName
		? `AutoSave: ${deviceName}`
		: `AutoSave: ${uaClass} (${clientIdShort})`;
	const now = new Date().toISOString();
	const existingSameClientEntry = Object.entries(profiles)
		.filter(([, value]) =>
			isAutoProfile(value) &&
			getProfileUaClass(value) === uaClass &&
			value.clientId === clientId,
		)
		.sort(sortByUpdatedAtDesc)[0];

	if (blockUpdate && !existingSameClientEntry) return;

	const id = existingSameClientEntry?.[0] ?? uuid();
	const createdAt: Profile["createdAt"] =
		existingSameClientEntry?.[1].createdAt ?? now;
	const updatedAt: Profile["updatedAt"] = existingSameClientEntry ? now : null;

	const profile: Profile = {
		name,
		createdAt,
		updatedAt,
		misskeyVersion: version,
		host,
		kind: "auto",
		uaClass,
		clientId,
		settings: getSettings(true),
	};
	await os.api("i/registry/set", {
		scope,
		key: id,
		value: profile,
	});

	await cleanupOldAutoSaves({ ...profiles, [id]: profile }, uaClass);
}

export function getSettings(deviceOnly): Profile["settings"] {
	const hot = {} as Record<keyof typeof defaultStore.def, unknown>;
	for (const key of Object.keys(defaultStore.def) as (keyof typeof defaultStore.def)[]) {
		if (deviceOnly && defaultStore.def?.[key]?.where !== "device" && defaultStore.def?.[key]?.where !== "deviceAccount") continue;
		hot[key] = defaultStore.state[key];
	}

	const cold = {} as Record<keyof typeof ColdDeviceStorage.default, unknown>;
	for (const key of Object.keys(ColdDeviceStorage.default) as (keyof typeof ColdDeviceStorage.default)[]) {
		cold[key] = ColdDeviceStorage.get(key);
	}

	return {
		hot,
		cold,
		fontSize: localStorage.getItem("fontSize"),
		avatarSize: localStorage.getItem("avatarSize"),
		useSystemFont: localStorage.getItem("useSystemFont") as "t" | null,
		wallpaper: localStorage.getItem("wallpaper"),
		wallpapers: localStorage.getItem("wallpapers"),
		wallpaperEntries: localStorage.getItem("wallpaperEntries"),
	};
}

/**
 * バックアップを適用する範囲
 *
 * @remarks
 * - `"account"`: この端末の、いまのアカウント専用の設定（`deviceAccount`）だけを戻す。
 *   ほかのアカウントには影響しない。
 * - `"all"`: 上に加えて、端末共通の設定（`device`・`ColdDeviceStorage`・フォントサイズ・壁紙）も戻す。
 *   端末共通の設定はアカウントで分かれていないため、このブラウザのすべてのアカウントに反映される。
 *
 * NB: アカウント単位の設定（`account`）はサーバーにあり、範囲とは別に「読み込むか」を尋ねる。
 *
 * @internal
 */
export type ApplyRange = "account" | "all";

/**
 * このブラウザで、いまのアカウント以外のアカウントが使われたことがあるか
 *
 * @remarks
 * 次のどちらかに、いまのアカウント以外の ID があれば「使われたことがある」とみなす。
 * - アカウント切り替え用に登録されたアカウントの一覧（{@link getAccounts}）
 * - 自動保存の記録（IndexedDB の `lastBackup`、アカウント ID → 時刻）。一覧から外したアカウントの分も残っている
 *
 * ほかのアカウントがある端末では、端末共通の設定を上書きするとそのアカウントの見た目も変わるため、
 * 適用範囲のおすすめを「このアカウントだけ」にする。
 *
 * @returns ほかのアカウントの記録があれば true
 * @internal
 */
export async function isDeviceSharedWithOtherAccounts(): Promise<boolean> {
	const isOther = (id: unknown) => typeof id === "string" && id !== $i?.id;

	const accounts = await getAccounts();
	if (accounts.some((account) => isOther(account.id))) return true;

	const lastBackupData = await get("lastBackup");
	if (lastBackupData == null || typeof lastBackupData !== "object") return false;
	return Object.keys(lastBackupData).some(isOther);
}

/**
 * サーバーに保存した設定のバックアップを、この端末に適用する
 *
 * @remarks
 * 最初に適用範囲（{@link ApplyRange}）を選んでもらう。選択肢の先頭と初期値はおすすめのほうにする。
 * - ほかのアカウントが使ったことのある端末: 「このアカウントの設定だけ」
 * - それ以外: 「端末共通の設定も含めてすべて」
 *
 * バックアップにアカウント単位の設定が入っているときは、範囲とは別に読み込むかを尋ねる。
 *
 * CHANGED: 以前は範囲を選べず、端末共通の設定を常に上書きしていた。
 * そのため、アカウントを切り替えて別アカウントのバックアップを適用すると、
 * 元のアカウントの端末設定まで置き換わっていた（2026-11-27 の @emtk / @info の件）。
 *
 * CHANGED: 「アカウント依存設定を読み込みますか？」の判定が逆になっていた
 * （「はい」で読まず「いいえ」で読む）のを直し、質問を書き込みの前にまとめて出すようにした。
 *
 * NB: 最後の「リロードしますか？」で「いいえ」を選んでも、設定はすでに書き換わっている。
 *
 * @param id - レジストリ `clientPreferencesProfiles` 上のバックアップのキー
 * @param options - 呼び出し元ごとの調整
 * @param options.intro - 範囲を選ぶ画面の先頭に出す文（初回ログイン時の「自動保存が見つかりました」など）
 * @returns 適用したら true、途中でやめたら false
 * @public
 */
export async function applyProfile(
	id: string,
	options: { intro?: string } = {},
): Promise<boolean> {
	const profiles = (await os.api("i/registry/get-all", { scope })) || {};

	const profile = profiles[id] as Profile | undefined;
	if (!profile) return false;

	const settings = profile.settings;

	// 適用範囲を選んでもらう。ほかのアカウントがいる端末では、影響の小さいほうをおすすめにする
	const recommended: ApplyRange = (await isDeviceSharedWithOtherAccounts())
		? "account"
		: "all";
	const rangeItems: { value: ApplyRange; text: string }[] = [
		{
			value: "account",
			text: ts._preferencesBackups.applyRangeAccount,
		},
		{
			value: "all",
			text: ts._preferencesBackups.applyRangeAll,
		},
	];
	if (recommended === "all") rangeItems.reverse();
	rangeItems[0].text += ts._preferencesBackups.applyRangeRecommended;

	const savedAt = new Date(profile.updatedAt ?? profile.createdAt);
	const savedAtText = Number.isNaN(savedAt.getTime())
		? "?"
		: savedAt.toLocaleString();
	const description = t("_preferencesBackups.applyRangeDescription", {
		date: savedAtText,
	});

	const { canceled: rangeCanceled, result: range } = await os.select<ApplyRange>({
		title: t("_preferencesBackups.applyRangeTitle", { name: profile.name }),
		text: options.intro ? `${options.intro}\n\n${description}` : description,
		items: rangeItems,
		default: recommended,
	});
	if (rangeCanceled) return false;

	const applyDeviceShared = range === "all";

	// アカウント単位の設定が入っているバックアップだけ、読み込むかを先に尋ねる
	const hasAccountSettings = (
		Object.keys(defaultStore.def) as (keyof typeof defaultStore.def)[]
	).some(
		(key) =>
			settings.hot[key] !== undefined &&
			defaultStore.def?.[key]?.where === "account",
	);
	let accountLoad = false;
	if (hasAccountSettings) {
		const { canceled: accountCanceled } = await os.yesno({
			type: "question",
			text: ts.loadAccountSettingsConfirm,
		});
		accountLoad = !accountCanceled;
	}

	// defaultStore
	for (const key of Object.keys(defaultStore.def) as (keyof typeof defaultStore.def)[]) {
		if (settings.hot[key] === undefined) continue;
		const where = defaultStore.def?.[key]?.where;
		const shouldApply =
			where === "deviceAccount" ||
			(where === "device" && applyDeviceShared) ||
			(where === "account" && accountLoad);
		if (shouldApply) {
			defaultStore.set(key, settings.hot[key]);
		}
	}

	// ここから下は端末共通の設定。「このアカウントだけ」のときは触らない
	if (applyDeviceShared) {
		applyDeviceSharedSettings(settings);
	}

	const { canceled: cancel2 } = await os.confirm({
		type: "info",
		text: ts.reloadToApplySetting,
	});
	if (cancel2) return true;

	unisonReload();
	return true;
}

/**
 * 端末共通の設定（`ColdDeviceStorage` と localStorage の表示設定）をバックアップの内容で上書きする
 *
 * @remarks
 * バックアップに値が無い項目は localStorage から削除する（＝初期値に戻る）。
 * WARNING: このブラウザのすべてのアカウントに反映される。呼ぶのは適用範囲が `"all"` のときだけにすること。
 *
 * @param settings - バックアップの `settings`
 * @internal
 */
function applyDeviceSharedSettings(settings: Profile["settings"]): void {
	// coldDeviceStorage
	for (const key of Object.keys(ColdDeviceStorage.default) as (keyof typeof ColdDeviceStorage.default)[]) {
		if (settings.cold[key] !== undefined) {
			ColdDeviceStorage.set(key, settings.cold[key]);
		}
	}

	// fontSize
	if (settings.fontSize) {
		localStorage.setItem("fontSize", settings.fontSize);
	} else {
		localStorage.removeItem("fontSize");
	}

	// avatarSize
	if (settings.avatarSize) {
		localStorage.setItem("avatarSize", settings.avatarSize);
	} else {
		localStorage.removeItem("avatarSize");
	}

	// useSystemFont
	if (settings.useSystemFont) {
		localStorage.setItem("useSystemFont", settings.useSystemFont);
	} else {
		localStorage.removeItem("useSystemFont");
	}

	// wallpaper
	if (settings.wallpaper != null) {
		localStorage.setItem("wallpaper", settings.wallpaper);
	} else {
		localStorage.removeItem("wallpaper");
	}

	// wallpaper
	if (settings.wallpapers != null) {
		localStorage.setItem("wallpapers", settings.wallpapers);
	} else {
		localStorage.removeItem("wallpapers");
	}

	// wallpaper entries
	if (settings.wallpaperEntries != null) {
		localStorage.setItem("wallpaperEntries", settings.wallpaperEntries);
	} else {
		localStorage.removeItem("wallpaperEntries");
	}
}
