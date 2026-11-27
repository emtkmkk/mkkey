/**
 * Client entry point
 */

// https://vitejs.dev/config/build-options.html#build-modulepreload
import "vite/modulepreload-polyfill";

import "@/style.scss";
import "@phosphor-icons/web/bold";
import "@phosphor-icons/web/fill";

//#region account indexedDB migration
import { get, set, del } from "@/scripts/idb-proxy";

const accounts = localStorage.getItem("accounts");
if (accounts != null) {
	set("accounts", JSON.parse(accounts));
	localStorage.removeItem("accounts");
}
//#endregion

import {
	computed,
	createApp,
	watch,
	markRaw,
	version as vueVersion,
	defineAsyncComponent,
} from "vue";
import { compareVersions } from "compare-versions";
import JSON5 from "json5";

import widgets from "@/widgets";
import directives from "@/directives";
import components from "@/components";
import { version, ui, lang, host } from "@/config";
import { applyFont, fontList } from "@/scripts/font";
import { applyTheme, Theme } from "@/scripts/theme";
import { isDeviceDarkmode } from "@/scripts/is-device-darkmode";
import { i18n } from "@/i18n";
import { confirm, alert, post, popup, toast, yesno, api } from "@/os";
import { stream } from "@/stream";
import * as sound from "@/scripts/sound";
import { $i, fetchAccount, login, updateAccount, signout } from "@/account";
import { showModerationWarningDialogIfNeeded } from "@/scripts/show-moderation-warning-dialog";
import { defaultStore, ColdDeviceStorage, userActions } from "@/store";
import {
	migrateLegacyCustomCssIfNeeded,
	applyCssSnippets,
} from "@/css-snippet";
import {
	emojiLoad,
	loadCachedEmojis,
	fetchInstance,
	fetchEmoji,
	fetchEmojiStats,
	fetchPlusEmoji,
	fetchAllEmoji,
	fetchAllEmojiNoCache,
	instance,
} from "@/instance";
import { makeHotkey } from "@/scripts/hotkey";
import { search } from "@/scripts/search";
import { deviceKind } from "@/scripts/device-kind";
import { initializeSw } from "@/scripts/initialize-sw";
import {
	postCloseNotificationsToSw,
	postDeveloperModeToSw,
	postSuppressPushWhenForegroundToSw,
} from "@/scripts/push-notification-sync";
import {
	refreshAppBadge,
	setupAppBadgeOnAppOpen,
	updateAppBadgeFromAccount,
} from "@/scripts/app-badge";
import { reloadChannel } from "@/scripts/unison-reload";
import { reactionPicker } from "@/scripts/reaction-picker";
import { getUrlWithoutLoginId } from "@/scripts/login-id";
import { getAccountFromId } from "@/scripts/get-account-from-id";
import getUserName from "@/scripts/get-user-name";
import {
	isMobileData,
	initializeDetectNetworkChange,
} from "@/scripts/datasaver";
import { acct } from "./filters/user";
import { applyProfile, autoSave, getCurrentUaClass, getProfileUaClass, isAutoProfile } from "./scripts/backup";
import { initializeWallpaperSync } from "@/scripts/wallpaper-sync";
import { draftsReady, getDraftsMap, setDraftsMap } from "@/scripts/drafts-store";
import { v4 as uuid } from "uuid";

declare global {
	interface Window {
		__MK_HEALTH_FRONTEND_LOGIN__?: boolean;
	}
}

let waitMessages: string[] = [];

// 指定したミリ秒だけ待つ非同期関数
const wait = async (ms: number) =>
	new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 非同期処理を、失敗時は指定ミリ秒待ってから再試行する。
 * 4回失敗するごとに待機時間を2倍にし、最大32秒まで増加させる。
 * 画面を開いている間は成功するまで繰り返す（ページがアンロードされるまで再試行し続ける）。
 *
 * @param fn - 実行する非同期関数（API取得など）
 * @param delayMs - 初回の失敗後の待機ミリ秒（既定: 1000）
 * @returns 成功時の戻り値
 * @internal
 */
const runWithRetryWhileOpen = async <T>(
	fn: () => Promise<T>,
	delayMs = 1000,
): Promise<T> => {
	const MAX_DELAY_MS = 32000;
	let currentDelay = delayMs;
	let failureCount = 0;

	for (;;) {
		try {
			return await fn();
		} catch (err) {
			failureCount++;
			if (failureCount % 4 === 0 && currentDelay < MAX_DELAY_MS) {
				currentDelay = Math.min(currentDelay * 2, MAX_DELAY_MS);
			}
			if (_DEV_) {
				console.warn(
					"Init retry: request failed, retrying after delay",
					{ err, currentDelay, failureCount },
				);
			}
			await wait(currentDelay);
		}
	}
};

const withTimeout = async <T>(promise: Promise<T>, ms: number, message: string) =>
	await Promise.race([
		promise,
		new Promise<T>((_, reject) => {
			setTimeout(() => {
				reject(new Error(message));
			}, ms);
		}),
	]);

// ヘックスカラーコードをRGBAに変換する関数
const hexToRgb = (hex: string) => {
	if (/^#[0-9A-Fa-f]{6}$/i.test(hex) || /^#[0-9A-Fa-f]{8}$/i.test(hex)) {
		hex = hex.replace(/^#/, "");
		const r = Number.parseInt(hex.substring(0, 2), 16);
		const g = Number.parseInt(hex.substring(2, 4), 16);
		const b = Number.parseInt(hex.substring(4, 6), 16);
		let a = 32;
		if (hex.length >= 8) {
			a = Number.parseInt(hex.substring(6, 8), 16);
		}
		return `rgba(${r},${g},${b},${a / 255})`;
	}
	return hex;
};

// エラーログの初期化
const initializeErrorLogging = async () => {
	const waitMsg = i18n.ts._init?.initializingErrorLog ?? "Initializing error log...";
	waitMessages.push(waitMsg);

	try {
		const currentDate = new Date();
		const formattedDate = `${currentDate.toLocaleDateString()} ${currentDate.toLocaleTimeString()}`;

		await withTimeout(
			set("errorLog", [`${formattedDate} - Cluckey v${version}`]),
			3000,
			"errorLog initialization timed out",
		);

		const logError = async (message: string) => {
			const now = new Date();
			const logtext = `${now.toLocaleDateString()} ${now.toLocaleTimeString()} - ${message}`;
			let currentLogs =
				(await withTimeout(get("errorLog"), 2000, "errorLog read timed out")) ||
				[];
			currentLogs.push(logtext);
			if (currentLogs.length > 50) {
				currentLogs = currentLogs.slice(-50);
			}
			await withTimeout(set("errorLog", currentLogs), 2000, "errorLog write timed out");
		};

		window.addEventListener("error", async (event) => {
			await logError(
				`${event.message} at ${event.filename}:${event.lineno}:${event.colno}`,
			);
		});

		window.addEventListener("unhandledrejection", async (event) => {
			const reason =
				typeof event.reason === "object"
					? JSON.stringify(event.reason)
					: event.reason;
			await logError(`Unhandled promise rejection: ${reason}`);
		});
	} catch (error) {
		console.error("Failed to initialize error logging", error);
	}

	if (_DEV_) {
		console.warn("Development mode!!!");

		console.info(`vue ${vueVersion}`);

		(window as any).$i = $i;
		(window as any).$store = defaultStore;

		window.addEventListener("error", (event) => {
			console.error(event);
			/*
			alert({
				type: 'error',
				title: 'DEV: Unhandled error',
				text: event.message
			});
			*/
		});

		window.addEventListener("unhandledrejection", (event) => {
			console.error(event);
			/*
			alert({
				type: 'error',
				title: 'DEV: Unhandled promise rejection',
				text: event.reason
			});
			*/
		});
	}
	waitMessages = waitMessages.filter((x) => x !== waitMsg);
};

// ビューポートの初期化
const initializeViewport = () => {
	const waitMsg = i18n.ts._init?.initializingViewport ?? "Initializing viewport...";
	waitMessages.push(waitMsg);

	// タッチデバイスでCSSの:hoverを機能させる
	document.addEventListener("touchend", () => {}, { passive: true });

	// 一斉リロード
	reloadChannel.addEventListener("message", (path) => {
		if (path !== null) location.href = path;
		else location.reload();
	});

	//#region SEE: https://css-tricks.com/the-trick-to-viewport-units-on-mobile/
	// TODO: いつの日にか消したい
        const supportsDynamicViewport = CSS.supports("height", "100dvh");
        const rootStyle = document.documentElement.style;
        const setViewportVariables = (height: number) => {
                const vh = height * 0.01;
                rootStyle.setProperty("--vh", `${vh}px`);
                rootStyle.setProperty("--wph", `${height}px`);
        };
        // キーボード展開時に追従させたくない用途向けの安定値
        const setStableViewportVariables = (height: number) => {
                const vh = height * 0.01;
                rootStyle.setProperty("--vh-stable", `${vh}px`);
                rootStyle.setProperty("--wph-stable", `${height}px`);
        };
        const applyWindowInnerHeight = (height: number) => {
                setStableViewportVariables(height);
                if (!supportsDynamicViewport) {
                        setViewportVariables(height);
                }
        };

        if (supportsDynamicViewport) {
                rootStyle.setProperty("--vh", "1dvh");
                rootStyle.setProperty("--wph", "100dvh");
        } else {
                setViewportVariables(window.innerHeight);
        }

        applyWindowInnerHeight(window.innerHeight);

        window.addEventListener("resize", () => {
                applyWindowInnerHeight(window.innerHeight);
        });

        const visualViewport = window.visualViewport;
        if (!supportsDynamicViewport && visualViewport) {
                const updateWithVisualViewport = () => {
                        setViewportVariables(visualViewport.height);
                };
                visualViewport.addEventListener("resize", updateWithVisualViewport, {
                        passive: true,
                });
                visualViewport.addEventListener("scroll", updateWithVisualViewport, {
                        passive: true,
                });
        }
	//#endregion

	// If mobile, insert the viewport meta tag
	if (["smartphone", "tablet"].includes(deviceKind)) {
		const viewport = document.getElementsByName("viewport").item(0);
		viewport.setAttribute(
			"content",
			`${viewport.getAttribute(
				"content",
			)}, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`,
		);
	}
	waitMessages = waitMessages.filter((x) => x !== waitMsg);
};

// ログインIDの初期化
const initializeLoginId = async () => {
	const params = new URLSearchParams(location.search);
	const loginId = params.get("loginId");
	const oauthError = params.get("oauth_error");
	const hasOauthError = !!oauthError;

	if (!loginId && !hasOauthError) return;

	const waitMsg = i18n.ts._init?.initializingLoginId ?? "Initializing login ID...";
	waitMessages.push(waitMsg);
	const target = getUrlWithoutLoginId(location.href);
	if (loginId && (!$i || $i.id !== loginId)) {
		const account = await getAccountFromId(loginId);
		if (account) {
			await login(account.token, target);
		}
	}
	history.replaceState({ misskey: "loginId" }, "", target);
	waitMessages = waitMessages.filter((x) => x !== waitMsg);

	if (hasOauthError) {
		alert({
			type: "error",
			text:
				oauthError === "invalid_client_id"
					? i18n.ts.somethingHappened
					: `${i18n.ts.somethingHappened} (${oauthError})`,
		});
	}
};

// ユーザーアカウントの取得とリフレッシュ
// NOTE: キャッシュ（$i?.token）がある場合は auth/validate の応答が返るまでスプラッシュで待機。応答が返るまでキャッシュでも進行しない。有効ならキャッシュで進行しバックグラウンドで /i を呼ぶ。signout はトークンが明確に無効な場合（403 または 200 で valid !== true）のみ。ネットワークエラー時はリトライして応答を待つ。
const fetchUserAccount = async () => {
	await initializeLoginId();
	if ($i?.token) {
		// キャッシュあり: /validate の応答が返るまで待機（応答が返るまで進行しない）。ネットワークエラー時はリトライ
		const token = $i.token;
		const RETRY_DELAY_MS = 1000;
		for (;;) {
			try {
				const res = await api("auth/validate", {}, token, true) as {
					valid?: boolean;
				};
				if (res?.valid !== true) {
					// トークン無効: signout が他アカウントあればそのアカウントでログイン試行、なければ未ログインでページ表示する
					await signout();
					return;
				}
				break;
			} catch (err) {
				const isAuthError =
					err &&
					typeof err === "object" &&
					"code" in err &&
					(err as { code: string }).code === "AUTHENTICATION_FAILED";
				if (isAuthError) {
					// 認証失敗: signout が他アカウントあればそのアカウントでログイン試行、なければ未ログインでページ表示する
					await signout();
					return;
				}
				// ネットワークエラーなど: リトライまで待って再試行（応答が返るまで進行しない）
				await wait(RETRY_DELAY_MS);
			}
		}
		// 有効と判定済み。バックグラウンドで /i を呼び updateAccount + isDeleted アラート
		fetchAccount(token)
			.then(async (account) => {
				// 別の端末で予約・解除していると、保存してある情報と食い違う。そのときは画面を選び直す
				const wasScheduled = $i?.accountDeletionScheduledAt != null;
				updateAccount(account);
				if (wasScheduled !== (account.accountDeletionScheduledAt != null)) {
					location.reload();
					return;
				}
				if (account.isDeleted) {
					alert({
						type: "warning",
						text: i18n.ts.accountDeletionInProgress,
					});
				}
				await showModerationWarningDialogIfNeeded(account, token);
			})
			.catch((err) => {
				if (_DEV_) console.warn("Background account refresh failed", err);
			});
	} else {
		const waitMsg = i18n.ts._init?.signingIn ?? "Signing in...";
		waitMessages.push(waitMsg);
		if (_DEV_) console.log("no account cache found");
		const i = (document.cookie.match(/igi=(\w+)/) || [null, null])[1];
		if (i && i !== "null") {
			try {
				document.body.innerHTML = "<div>Please wait...</div>";
				await login(i);
			} catch (err) {
				document.body.innerHTML = '<div id="err">Oops!</div>';
			}
		} else {
			if (_DEV_) console.log("not signed in");
		}
		waitMessages = waitMessages.filter((x) => x !== waitMsg);
	}
};

// サービスワーカーとインスタンスメタ情報の取得の初期化

const initializeUserWallpaperSync = async () => {
	if ($i) {
		await initializeWallpaperSync();
	}
};

const initializeServiceWorkerAndFetchInstanceMeta = async () => {
	const waitInstanceMsg = i18n.ts._init?.fetchingInstance ?? "Fetching instance info...";
	waitMessages.push(waitInstanceMsg);
	const fetchInstanceMetaPromise = fetchInstance();
	fetchInstanceMetaPromise.then(async () => {
		waitMessages = waitMessages.filter((x) => x !== waitInstanceMsg);
		const waitMsg = i18n.ts._init?.initializingServiceWorker ?? "Initializing service worker...";
		waitMessages.push(waitMsg);
		localStorage.setItem("v", instance.version);

		const localeVersion = localStorage.getItem("localeVersion");
		const currentLocale = localStorage.getItem("locale");
		if (localeVersion !== instance.version || !currentLocale) {
			const langKey = localStorage.getItem("lang") || "ja-JP";
			try {
				const res = await fetch(`/assets/locales/${langKey}.${instance.version}.json`);
				if (res.ok) {
					const text = await res.text();
					localStorage.setItem("locale", text);
					localStorage.setItem("localeVersion", instance.version);
					i18n.ts = JSON.parse(text) as typeof i18n.ts;
				}
			} catch {
				// 取得失敗時は既存キャッシュのまま（ensureLocaleAndApply で既に反映済み）
			}
		}

		initializeSw();
		waitMessages = waitMessages.filter((x) => x !== waitMsg);
	});
	return fetchInstanceMetaPromise;
};

/**
 * 外部アプリの許可画面（MiAuth / 旧式の認証）か
 *
 * @remarks
 * 許可画面はサイドバーなどを出さず、全画面の中央にカードを置いて見せるため zen UI で表示する。
 * ログインしていなくても同じ見た目にする（visitor UI のヘッダーを出さない）。
 *
 * @internal
 */
const isAuthPage = /^\/(mi)?auth\//.test(location.pathname);

// アプリの初期化
const initializeApp = async (minimumLoadPromise: Promise<unknown>) => {
	const waitMsg = i18n.ts._init?.initializingApp ?? "Initializing app...";
	waitMessages.push(waitMsg);
	const app = createApp(
		window.location.search === "?zen" || isAuthPage
			? defineAsyncComponent(() => import("@/ui/zen.vue"))
			: !$i
				? defineAsyncComponent(() => import("@/ui/visitor.vue"))
				// アカウント削除を予約中なら、いつもの画面の代わりに専用画面だけを出す（予約中は解除のほか何もできない）
				: $i.accountDeletionScheduledAt
					? defineAsyncComponent(() => import("@/ui/account-deletion-scheduled.vue"))
				: ui === "deck" && location.pathname === "/"
					? defineAsyncComponent(() => import("@/ui/deck.vue"))
					: ui === "classic"
						? defineAsyncComponent(() => import("@/ui/classic.vue"))
						: defineAsyncComponent(() => import("@/ui/universal.vue")),
	);

	app.config.errorHandler = async (err, vm, info) => {
		const waitMsg = i18n.ts._init?.initializingErrorLog2 ?? "Initializing error log (2)...";
		waitMessages.push(waitMsg);
		const currentDate = new Date();
		const formattedDate = `${currentDate.toLocaleDateString()} ${currentDate.toLocaleTimeString()}`;

		const error = err instanceof Error ? err : null;
		const vmName = vm?.$options?.name || vm?.$options?.__name || "unknown";

		// エラーログのテキストを生成
		const logtext = `${formattedDate} - VueError: ${[
			err?.toString(),
			info,
			`component:${vmName}`,
			error?.stack ? `stack:${error.stack}` : null,
		].filter(Boolean).join(" - ")}`;

		let currentLogs = (await get("errorLog")) || [];
		currentLogs.push(logtext);

		if (currentLogs.length > 50) {
			currentLogs = currentLogs.slice(-50);
		}

		await set("errorLog", currentLogs);
		if (_DEV_) {
			console.error("[VueError]", { err, info, component: vmName });
		}
		waitMessages = waitMessages.filter((x) => x !== waitMsg);
	};

	if (_DEV_) {
		app.config.performance = true;
	}

	app.config.globalProperties = {
		$i,
		$store: defaultStore,
		$instance: instance,
		$t: i18n.t,
		$ts: i18n.ts,
	};

	widgets(app);
	directives(app);
	components(app);

	waitMessages = waitMessages.filter((x) => x !== waitMsg);
	initializeSplashScreen(minimumLoadPromise);

	// https://github.com/misskey-dev/misskey/pull/8575#issuecomment-1114239210
	// なぜかinit.tsの内容が2回実行されることがあるため、mountするdivを1つに制限する
	const rootEl = (() => {
		const PRIMARY_MOUNT_DIV_ID = "cluckey_app";
		const LEGACY_MOUNT_DIV_ID = "calckey_app";
		// NOTE: 旧 ID でマウント済みの環境を壊さないため、既存要素があればそのまま再利用する。
		const currentEl =
			document.getElementById(PRIMARY_MOUNT_DIV_ID) ??
			document.getElementById(LEGACY_MOUNT_DIV_ID);

		if (currentEl) {
			console.warn("multiple import detected");
			return currentEl;
		}

		const rootEl = document.createElement("div");
		rootEl.id = PRIMARY_MOUNT_DIV_ID;
		document.body.appendChild(rootEl);
		return rootEl;
	})();

	app.mount(rootEl);

	// boot.jsのやつを解除
	window.onerror = null;
	window.onunhandledrejection = null;
};

// スプラッシュスクリーンの初期化
const initializeSplashScreen = async (minimumLoadPromise: Promise<unknown>) => {
	const waitMsg = i18n.ts._init?.removingSplash ?? "Removing splash screen...";
	waitMessages.push(waitMsg);

	const splashText = document.getElementById("splashText");

	if (splashText) await minimumLoadPromise;

	const splash = document.getElementById("splash");
	if (splash) {
		splash.addEventListener("transitionend", () => {
			splash.remove();
		});
		splash.style.opacity = "0";
		splash.style.pointerEvents = "none";
		waitMessages = waitMessages.filter((x) => x !== waitMsg);
	}
};

const versionCheck = () => {
	// クライアントが更新されたか？
	const lastVersion = localStorage.getItem("lastVersion");

	if (lastVersion !== version) {
		localStorage.setItem("lastVersion", version);

		// テーマリビルドするため
		localStorage.removeItem("theme");

		// スキップするバージョン
		const skipVersion = ["14.0.0-dev10-mkk35."];

		try {
			if (lastVersion != null && defaultStore.state.showMiniUpdates) {
				// ログインしてる場合だけ
				if ($i) {
					popup(
						defineAsyncComponent(() => import("@/components/MkUpdated.vue")),
						{},
						{},
						"closed",
					);
				}
			}
		} catch (err) {
			console.error(err);
		}
	}
};

// テーマの初期化
const initializeTheme = () => {
	watch(
		defaultStore.reactiveState.darkMode,
		(darkMode) => {
			applyTheme(
				darkMode
					? ColdDeviceStorage.get("darkTheme")
					: ColdDeviceStorage.get("lightTheme"),
			);
		},
		{ immediate: localStorage.theme == null },
	);

	const darkTheme = computed(ColdDeviceStorage.makeGetterSetter("darkTheme"));
	const lightTheme = computed(ColdDeviceStorage.makeGetterSetter("lightTheme"));

	watch(darkTheme, (theme) => {
		if (defaultStore.state.darkMode) {
			applyTheme(theme);
		}
	});

	watch(lightTheme, (theme) => {
		if (!defaultStore.state.darkMode) {
			applyTheme(theme);
		}
	});

	//#region Sync dark mode
	if (ColdDeviceStorage.get("syncDeviceDarkMode")) {
		defaultStore.set("darkMode", isDeviceDarkmode());
	}

	window.matchMedia("(prefers-color-scheme: dark)").addListener((mql) => {
		if (ColdDeviceStorage.get("syncDeviceDarkMode")) {
			defaultStore.set("darkMode", mql.matches);
		}
	});
	//#endregion

	//#region Auto switch data saver
	if (defaultStore.state.autoSwitchDataSaver) {
		defaultStore.set("enableDataSaverMode", isMobileData());
		initializeDetectNetworkChange();
	}
	//#endregion

	document.documentElement.style.setProperty(
		"--publicColor",
		hexToRgb(defaultStore.state.publicColor),
	);
	document.documentElement.style.setProperty(
		"--homeColor",
		hexToRgb(defaultStore.state.homeColor),
	);
	document.documentElement.style.setProperty(
		"--followerColor",
		hexToRgb(defaultStore.state.followerColor),
	);
	document.documentElement.style.setProperty(
		"--specifiedColor",
		hexToRgb(defaultStore.state.specifiedColor),
	);
	document.documentElement.style.setProperty(
		"--circleColor",
		hexToRgb(defaultStore.state.circleColor),
	);
	document.documentElement.style.setProperty(
		"--localOnlyColor",
		hexToRgb(defaultStore.state.localOnlyColor),
	);

	try {
		const reInit =
			darkTheme?.name === "Rosé Pine" && lightTheme?.name === "l-rosepinedawn";
		if (
			defaultStore.state.themeInitial ||
			(reInit && !defaultStore.state.completedReInit)
		) {
			if (instance.defaultLightTheme != null)
				ColdDeviceStorage.set(
					"lightTheme",
					JSON5.parse(instance.defaultLightTheme),
				);
			if (instance.defaultDarkTheme != null)
				ColdDeviceStorage.set(
					"darkTheme",
					JSON5.parse(instance.defaultDarkTheme),
				);
			defaultStore.set("themeInitial", false);
			defaultStore.set("completedReInit", true);
		}
	} catch (e) {
		console.log(e);
	}
};

// カスタムフォントの初期化
const initializeCustomFont = () => {
	if (defaultStore.state.randomCustomFont) {
		if (defaultStore.state.includesRandomEsenapaj) {
			const _fontList = Object.keys(fontList);
			defaultStore.set(
				"customFont",
				_fontList[Math.floor(Math.random() * _fontList.length)],
			);
		} else {
			if (defaultStore.state.customFont !== "esenapaj") {
				const _fontList = Object.keys(fontList).filter((x) => x !== "esenapaj");
				defaultStore.set(
					"customFont",
					_fontList[Math.floor(Math.random() * _fontList.length)],
				);
			}
		}
	}

	if (defaultStore.state.customFont) {
		applyFont(defaultStore.state.customFont);
	}

	watch(defaultStore.reactiveState.customFont, (font) => {
		applyFont(font);
	});
};

const initializeBlurEffect = () => {
	watch(
		defaultStore.reactiveState.useBlurEffectForModal,
		(v) => {
			document.documentElement.style.setProperty(
				"--modalBgFilter",
				v ? "blur(4px)" : "none",
			);
		},
		{ immediate: true },
	);

	watch(
		defaultStore.reactiveState.useBlurEffect,
		(v) => {
			if (v && deviceKind !== "smartphone") {
				document.documentElement.style.removeProperty("--blur");
			} else {
				document.documentElement.style.setProperty("--blur", "none");
			}
		},
		{ immediate: true },
	);
};

const initializeReloadDialog = () => {
	let reloadDialogShowing = false;
	stream.on("_disconnected_", async () => {
		if (defaultStore.state.serverDisconnectedBehavior === "reload") {
			location.reload();
		} else if (defaultStore.state.serverDisconnectedBehavior === "dialog") {
			if (reloadDialogShowing) return;
			reloadDialogShowing = true;
			const { canceled } = await confirm({
				type: "warning",
				title: i18n.ts.disconnectedFromServer,
				text: i18n.ts.reloadConfirm,
			});
			reloadDialogShowing = false;
			if (!canceled) {
				location.reload();
			}
		}
	});
};

const initializePlugins = () => {
	import("./plugin").then(({ launchPlugins }) => {
		void launchPlugins();
	});
};

/** カスタム CSS スニペットのレガシー移行と DOM 同期（boot.js 注入との二重注入を防ぐ） */
const initializeCssSnippets = () => {
	migrateLegacyCustomCssIfNeeded();
	applyCssSnippets();
};

const initializeEmoji = async () => {
        // 端末に保存してある一覧を先に入れる。通信（emojis/latest など）を待つ間に描画された絵文字が
        // 一覧に無い扱いになり、後から画像を読み直すのを防ぐ
        await loadCachedEmojis();

        fetchEmojiStats(defaultStore.state.enableDataSaverMode ? 31 : 120);

        const [remoteEmojiData, cachedEmojiData, emojiFetchAttemptDateRaw, lastFetchModeMaxRaw] =
                await Promise.all([
                        get("remoteEmojiData"),
                        get("emojiData"),
                        get("emojiFetchAttemptDate"),
                        get("lastFetchModeMax"),
                ]);

        const toTimestamp = (value: unknown): number | null => {
                if (value == null) return null;
                if (typeof value === "number") {
                        return Number.isFinite(value) ? value : null;
                }
                const date = value instanceof Date ? value : new Date(value as any);
                const timestamp = date.valueOf();
                return Number.isNaN(timestamp) ? null : timestamp;
        };

        let serverUpdatedAt: number | null = null;
        try {
                const latest = await api("emojis/latest");
                serverUpdatedAt = toTimestamp(latest?.emojiUpdatedAt);
        } catch (err) {
                console.warn("絵文字の更新時刻の取得に失敗しました", err);
        }

        const localUpdatedAt = toTimestamp((cachedEmojiData as any)?.emojiUpdatedAt);
        const serverMatchesLocalCache =
                serverUpdatedAt !== null &&
                localUpdatedAt !== null &&
                serverUpdatedAt <= localUpdatedAt;

        const TWELVE_HOURS = 1000 * 60 * 60 * 12;

        const localFetchDate = toTimestamp((cachedEmojiData as any)?.emojiFetchDate);
        const hasLocalEmojis = Array.isArray((cachedEmojiData as any)?.emojis)
                ? ((cachedEmojiData as any)?.emojis?.length ?? 0) > 0
                : false;
        const localFetchIsStale =
                localFetchDate === null || Date.now() - localFetchDate >= TWELVE_HOURS;

        if (!hasLocalEmojis || !serverMatchesLocalCache || localFetchIsStale) {
                fetchEmoji();
        }

        const defaultRemoteEmojisFetchMode = defaultStore.def.remoteEmojisFetch.default;
        let fetchModeMax =
                defaultStore.state.remoteEmojisFetch ?? defaultRemoteEmojisFetchMode ?? "all";

        const storedLastFetchModeMax =
                typeof lastFetchModeMaxRaw === "string" ? lastFetchModeMaxRaw : undefined;
        const fetchModeChanged =
                storedLastFetchModeMax !== undefined && fetchModeMax !== storedLastFetchModeMax;

        const fetchAttemptDate = toTimestamp(emojiFetchAttemptDateRaw);
        const remoteFetchDate = toTimestamp((remoteEmojiData as any)?.emojiFetchDate);
        const emojiFetchDateInt = Math.max(remoteFetchDate ?? 0, fetchAttemptDate ?? 0);

        const fetchTimeBorder = defaultStore.state.enableDataSaverMode
                ? 1000 * 60 * 60 * 24
                : 1000 * 60 * 60 * 6;

        const remoteFetchIsStale =
                emojiFetchDateInt === 0 || Date.now() - emojiFetchDateInt >= fetchTimeBorder;

        if (
                fetchModeMax === "always" ||
                remoteFetchIsStale ||
                fetchModeChanged
        ) {
                if (fetchModeMax !== "keep") {
                        localStorage.removeItem("emojiData");
                        localStorage.removeItem("remoteEmojiData");
                        localStorage.removeItem("lastFetchModeMax");
                        localStorage.removeItem("emojiFetchAttemptDate");
                        await del("remoteEmojiData");
                }

                if (fetchModeMax === "once") {
                        const lastFetchModeMax = storedLastFetchModeMax ?? fetchModeMax;
                        fetchModeMax = lastFetchModeMax;
                        defaultStore.set("remoteEmojisFetch", lastFetchModeMax);
                }

                await set("lastFetchModeMax", fetchModeMax);
                await set("emojiFetchAttemptDate", Date.now());

                if (fetchModeMax === "always") {
                        fetchAllEmojiNoCache();
                } else if (fetchModeMax === "all") {
                        fetchAllEmoji().catch(() => {
                                fetchPlusEmoji();
                        });
                } else if (fetchModeMax === "plus") {
                        fetchPlusEmoji();
                }
        }

        await set("lastFetchModeMax", fetchModeMax);
        emojiLoad();
};

const saveFailedQueueDatas = async () => {
	if (defaultStore.state.queueDatas?.length) {
		await draftsReady();
		for (let i = defaultStore.state.queueDatas?.length - 1; i >= 0; i--) {
			try {
				const draftData = getDraftsMap();

				if (
					!defaultStore.state.queueDatas[i].draftData?.key ||
					!defaultStore.state.queueDatas[i].draftData?.data
				)
					continue;

				const key =
					defaultStore.state.queueDatas[i].draftData.key ??
					`auto:${uuid()?.slice(0, 8)}`;

				const data = draftData[key];
				if (data?.data) {
					if (
						data.data.text ||
						(data.data.useCw && data.data.cw) ||
						data.data.files?.length ||
						data.data.poll ||
						(data.data.referenceIds?.length && data.data.referencesFlg === true)
					) {
						draftData[`auto:${uuid()?.slice(0, 8)}`] =
							defaultStore.state.queueDatas[i].draftData;
						setDraftsMap(draftData);
						return;
					}
				}
				draftData[key] = defaultStore.state.queueDatas[i].draftData;
				setDraftsMap(draftData);
			} catch (e) {
				console.log(e);
			}
		}
		defaultStore.set("queueDatas", []);
		toast("前回未送信の投稿を下書きに保存しました。");
	}
};

const showLocalPostsTutorial = async () => {
	if (
		$i &&
		defaultStore.state.tutorial === -1 &&
		defaultStore.isDefault("showLocalPostsInfoPopup") &&
		$i.followingCount >= 10 &&
		!instance.disableLocalTimeline
	) {
		if (defaultStore.isDefault("showLocalPostsInTimeline")) {
			const { canceled } = await yesno({
				type: "question",
				text: i18n.ts.homeTlFollowOnlyConfirm,
			});
			if (!canceled) {
				defaultStore.set("showLocalPostsInTimeline", "social");
				defaultStore.set("showLocalPostsInfoPopup", true);
				location.reload();
			} else {
				defaultStore.set("showLocalPostsInTimeline", "home");
				defaultStore.set("showLocalPostsInfoPopup", true);
			}
		} else {
			defaultStore.set("showLocalPostsInfoPopup", true);
		}
	}
};

const showInviteTutorial = async () => {
	if (
		$i &&
		!defaultStore.state.showInviteInfoPopupAccount &&
		!defaultStore.state.showInviteInfoPopupDevice
	) {
		// 招待可能条件
		// 登録から(7日-((投稿数-20)*1.5時間))経過
		// ただし1日未満にはならない
		// 投稿数が20以上
		const eTime = $i
			? Date.now() - new Date($i.createdAt).valueOf()
			: undefined;
		const inviteBorder = eTime
			? eTime > 7 * 24 * 60 * 60 * 1000
				? 7 * 24 * 60 * 60 * 1000
				: Math.max(
						7 * 24 * 60 * 60 * 1000 - $i.notesCount * 90 * 60 * 1000,
						24 * 60 * 60 * 1000,
					)
			: undefined;
		const canInvite = $i
			? (eTime ?? 0) > (inviteBorder ?? 0) &&
				$i.notesCount >= 20 &&
				!$i.isSilenced &&
				$i.canInvite
			: false;
		if (defaultStore.state.tutorial === -1 && canInvite) {
			await alert({
				type: "info",
				text: i18n.ts.inviteCodeUnlocked,
			});
			defaultStore.set("showInviteInfoPopupAccount", true);
			defaultStore.set("showInviteInfoPopupDevice", true);
		}
	} else {
		if (
			!(
				defaultStore.state.showInviteInfoPopupAccount &&
				defaultStore.state.showInviteInfoPopupDevice
			)
		) {
			defaultStore.set("showInviteInfoPopupDevice", true);
			defaultStore.set("showInviteInfoPopupAccount", true);
		}
	}
};

const showMultiReactionTutorial = async () => {
	if (!defaultStore.state.showMultiReactionInfoPopup) {
		const canMultiReaction = $i && $i.patron;
		if (defaultStore.state.tutorial === -1 && canMultiReaction) {
			await alert({
				type: "info",
				text: i18n.ts.multiReactionUnlocked,
			});
			defaultStore.set("showMultiReactionInfoPopup", true);
		}
	}
};

const initializePowerMode = () => {
	if (defaultStore.state.powerMode) {
		import("activate-power-mode").then((module) => {
			const powerMode = module.default;
			powerMode.shake = !defaultStore.state.powerModeNoShake;
			powerMode.colorful = !!defaultStore.state.powerModeColorful;
			if (powerMode.setSettings) {
				powerMode.setSettings({
					particleMinCount: defaultStore.state.powerModeParticleCount, // パーティクルの最低数
					particleMaxCount: Math.round(
						defaultStore.state.powerModeParticleCount * 2.5,
					), // パーティクルの最大数
					shakeMinIntensity: Math.ceil(
						defaultStore.state.powerModeShakePower / 5,
					), // 画面の揺れの最低強度
					shakeMaxIntensity: defaultStore.state.powerModeShakePower, // 画面の揺れの最高強度
					particleSize: defaultStore.state.powerModeParticleSize, // パーティクルのサイズ
					gravity: defaultStore.state.powerModeParticleGravity / 400, // 重力
					xOffset: defaultStore.state.powerModeParticleX, // 出現位置の横のずれ
					yOffset: defaultStore.state.powerModeParticleY, // 出現位置の縦のずれ
					spreadX: defaultStore.state.powerModeParticleSpreadX, // パーティクルの飛び散る広さ X
					spreadY: defaultStore.state.powerModeParticleSpreadY, // パーティクルの飛び散る広さ Y
					alphaDecay: 0.96, // パーティクルの透明度減衰度
					colorfulParticles: defaultStore.state.powerModeSuperColorful, // パーティクルの色を個別にするかどうか
				});
			}
			window.addEventListener("input", powerMode);
			watch(
				[
					defaultStore.reactiveState.powerModeNoShake,
					defaultStore.reactiveState.powerModeColorful,
					defaultStore.reactiveState.powerModeParticleCount,
					defaultStore.reactiveState.powerModeShakePower,
					defaultStore.reactiveState.powerModeParticleSize,
					defaultStore.reactiveState.powerModeParticleGravity,
					defaultStore.reactiveState.powerModeParticleX,
					defaultStore.reactiveState.powerModeParticleY,
					defaultStore.reactiveState.powerModeParticleSpreadX,
					defaultStore.reactiveState.powerModeParticleSpreadY,
					defaultStore.reactiveState.powerModeSuperColorful,
				],
				() => {
					powerMode.shake = !defaultStore.state.powerModeNoShake;
					powerMode.colorful = !!defaultStore.state.powerModeColorful;
					if (powerMode.setSettings) {
						powerMode.setSettings({
							particleMinCount: defaultStore.state.powerModeParticleCount, // パーティクルの最低数
							particleMaxCount: Math.round(
								defaultStore.state.powerModeParticleCount * 2.5,
							), // パーティクルの最大数
							shakeMinIntensity: Math.ceil(
								defaultStore.state.powerModeShakePower / 5,
							), // 画面の揺れの最低強度
							shakeMaxIntensity: defaultStore.state.powerModeShakePower, // 画面の揺れの最高強度
							particleSize: defaultStore.state.powerModeParticleSize, // パーティクルのサイズ
							gravity: defaultStore.state.powerModeParticleGravity / 400, // 重力
							xOffset: defaultStore.state.powerModeParticleX, // 出現位置の横のずれ
							yOffset: defaultStore.state.powerModeParticleY, // 出現位置の縦のずれ
							spreadX: defaultStore.state.powerModeParticleSpreadX, // パーティクルの飛び散る広さ X
							spreadY: defaultStore.state.powerModeParticleSpreadY, // パーティクルの飛び散る広さ Y
							alphaDecay: 0.96, // パーティクルの透明度減衰度
							colorfulParticles: defaultStore.state.powerModeSuperColorful, // パーティクルの色を個別にするかどうか
						});
					}
				},
			);
		});
	}
};

const initializeHiddenIconUsers = () => {
	if (
		defaultStore.state.hiddenIconUserIds?.length &&
		defaultStore.state.hiddenIconUserIds?.length !==
			defaultStore.state.hiddenIconUserAccts?.filter((x) => x.includes("@"))
				.length
	) {
		api("users/show", {
			userIds: defaultStore.state.hiddenIconUserIds,
		}).then((_users) => {
			const userIds = _users.map((x) => x.id);
			const userAccts = _users.map(
				(x) => acct(x) + (x.host == null ? `@${host}` : ""),
			);
			defaultStore.set("hiddenIconUserIds", userIds);
			defaultStore.set("hiddenIconUserAccts", userAccts);
		});
	}
};

const checkUnlockDeveloperMode = () => {
	if (
		!defaultStore.state.unlockDeveloperSettings &&
		defaultStore.state.developer
	) {
		defaultStore.set("unlockDeveloperSettings", true);
	}
};

const processMiniSilenced = () => {
	if ($i?.isMiniSilenced) {
		if (defaultStore.state.rememberNoteVisibility) {
			if (defaultStore.state.visibility === "public")
				defaultStore.set("visibility", "home");
		} else {
			if (defaultStore.state.defaultNoteVisibility === "public")
				defaultStore.set("defaultNoteVisibility", "home");
		}
	}
};

const postSleepModeCancel = () => {
	if (
		defaultStore.state.postStartSleep &&
		localStorage.getItem("sleepCancel") === "y"
	) {
		api("notes/create", {
			text: i18n.ts.sleepModeOff,
			visibility: defaultStore.state.rememberNoteVisibility
				? defaultStore.state.visibility
				: defaultStore.state.defaultNoteVisibility,
			localOnly: defaultStore.state.rememberNoteVisibility
				? defaultStore.state.localAndFollower
				: defaultStore.state.defaultNoteLocalAndFollower,
		});
		localStorage.removeItem("sleepCancel");
	}
};

const storeConfigMigration = () => {
	if (!defaultStore.state.pickerConfigMigration) {
		if (defaultStore.state.reactionPickerSize < 0)
			defaultStore.set("reactionPickerVAlign", 0);
		if (!defaultStore.isDefault("reactionPickerWidth"))
			defaultStore.set(
				"reactionPickerWidth",
				defaultStore.state.reactionPickerWidth + 4,
			);
		defaultStore.set("pickerConfigMigration", true);
	}
	if (defaultStore.state.reactionPickerHeight < 11)
		defaultStore.set("reactionPickerHeight", 65);
};

const loadIosPwaSplash = async () => {
  // PWA判定
  const isPwa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // PWAとして起動している場合、実行せずreturn
  if (isPwa) {
    return;
  }

	const themeColor = "#31748f"
  let splashColor = themeColor || '#31748f';
  try {
    const storedTheme = localStorage.getItem('theme');
    if (storedTheme) {
      const parsedTheme = JSON.parse(storedTheme);
      if (parsedTheme && parsedTheme.bg) {
        const bgVal = parsedTheme.bg;
        if (bgVal.includes('linear-gradient')) {
          // グラデーションがある場合、HEXカラーを抽出
          const match = bgVal.match(/#([0-9a-fA-F]{3,8})/);
          if (match && match[0]) {
            splashColor = match[0];
          } else {
            splashColor = themeColor || '#31748f';
          }
        } else {
          splashColor = bgVal;
        }
      } else {
        // bgが無い場合
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
          splashColor = '#000000';
        } else {
          splashColor = '#ffffff';
        }
      }
    } else {
      // themeが無い場合
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        splashColor = '#000000';
      } else {
        splashColor = '#ffffff';
      }
    }
  } catch (e) {
    splashColor = themeColor || '#31748f';
  }

  const iosPWASplashScript = document.createElement('script');
  iosPWASplashScript.src = "https://cdn.jsdelivr.net/npm/ios-pwa-splash@1.0.0/cdn.min.js";
  iosPWASplashScript.onload = () => {
    try {
      iosPWASplash('/apple-touch-icon.png', splashColor);
    } catch (err) {
      console.warn("iosPWASplash failed to load or execute:", err);
    }
  };
  iosPWASplashScript.onerror = (err) => {
    console.warn("Failed to load iosPWASplash script:", err);
  };
  document.head.appendChild(iosPWASplashScript);
};


const autoSaveConfig = async () => {
	const lastBackupData = await get("lastBackup");
	if (!lastBackupData) await set("lastBackup", {});
	if (typeof lastBackupData === "number")
		await set("lastBackup", { [$i.id]: lastBackupData });
	const lastBackup = lastBackupData?.[$i.id]
		? Number.parseInt(lastBackupData?.[$i.id])
		: 0;
	if (
		defaultStore.state.autoSaveBackup &&
		Date.now() - lastBackup > 66 * 60 * 60 * 1000
	) {
		if (lastBackup === 0) {
			try {
				const profiles =
					(await api("i/registry/get-all", {
						scope: ["clientPreferencesProfiles"],
					})) || {};
				const uaClass = getCurrentUaClass();
				const latestAutoBackup = Object.entries(profiles)
					.filter(([, value]) => isAutoProfile(value))
					.filter(([, value]) => getProfileUaClass(value) === uaClass)
					.sort((a, b) => {
						const aTime = Date.parse(a[1].updatedAt ?? a[1].createdAt);
						const bTime = Date.parse(b[1].updatedAt ?? b[1].createdAt);
						const normalizedATime = Number.isNaN(aTime)
							? Number.NEGATIVE_INFINITY
							: aTime;
						const normalizedBTime = Number.isNaN(bTime)
							? Number.NEGATIVE_INFINITY
							: bTime;
						if (normalizedATime === normalizedBTime) {
							return a[0].localeCompare(b[0]);
						}
						return normalizedBTime - normalizedATime;
					})[0];

				if (latestAutoBackup) {
					const [key] = latestAutoBackup;
					// CHANGED: 以前は断ると autoSaveBackup（端末共通の設定）を false にしていたため、
					// このブラウザの全アカウントの自動保存が止まっていた。
					// いまは適用してもしなくても「このアカウントは確認済み」と記録するだけにする。
					// NB: applyProfile は最後にリロードするので、記録はその前に済ませておく
					await set("lastBackup", {
						...lastBackupData,
						[$i.id]: Date.now(),
					});
					// 範囲の選択画面の中で「自動保存が見つかりました」と伝える（やめるもその画面でできる）
					await applyProfile(key, { intro: i18n.ts.restoreSettingsConfirm });
				} else {
					if (
						$i?.createdAt &&
						Date.now() - Date.parse($i?.createdAt) > 66 * 60 * 60 * 1000
					) {
						try {
							await autoSave(true);
							await set("lastBackup", {
								...lastBackupData,
								[$i.id]: Date.now(),
							});
						} catch (e) {
							console.log(e);
						}
						toast("端末設定を自動保存しました！");
					}
				}
			} catch (e) {
				console.log(e);
			}
		} else {
			try {
				await autoSave(lastBackup <= 1);
				await set("lastBackup", { ...lastBackupData, [$i.id]: Date.now() });
			} catch (e) {
				console.log(e);
			}
			toast("端末設定を自動保存しました！");
		}
	}
};

const showLastUsedToast = (ms: number) => {
	if (!$i) return;
	// 三日前以上前なら
	if (ms > 1000 * 60 * 60 * 72) {
		toast(
			i18n.t("welcomeBackWithNameLong", {
				days: Math.floor(ms / (1000 * 60 * 60 * 24)),
				name: getUserName($i, true),
			}),
		);
	}
	// 二日前以上前なら
	else if (ms > 1000 * 60 * 60 * 48) {
		toast(
			i18n.t("welcomeBackWithNameSleep", {
				name: getUserName($i, true),
			}),
		);
	}
	// 一日前以上前なら
	else if (ms > 1000 * 60 * 60 * 24) {
		toast(
			i18n.t("welcomeBackWithName", {
				name: getUserName($i, true),
			}),
		);
	}
	// 一時間半以上前なら
	else if (ms > 1000 * 60 * 90) {
		// 時間に合わせて挨拶
		const now = new Date();
		if (now.getHours() >= 5 && now.getHours() <= 10) {
			toast(
				i18n.t("welcomeBackWithNameMorning", {
					name: getUserName($i, true),
				}),
			);
		} else if (now.getHours() >= 11 && now.getHours() <= 15) {
			toast(
				i18n.t("welcomeBackWithNameNoon", {
					name: getUserName($i, true),
				}),
			);
		} else if (now.getHours() >= 16 && now.getHours() <= 18) {
			if (now.getDay() >= 1 && now.getDay() <= 5) {
				toast(
					i18n.t("welcomeBackWithNameEvening", {
						name: getUserName($i, true),
					}),
				);
			} else {
				toast(
					i18n.t("welcomeBackWithNameNoon", {
						name: getUserName($i, true),
					}),
				);
			}
		} else {
			toast(
				i18n.t("welcomeBackWithNameNight", {
					name: getUserName($i, true),
				}),
			);
		}
	}
};

const initializeStream = () => {
	const main = markRaw(stream.useChannel("main", null, "System"));

	// 自分の情報が更新されたとき
	main.on("meUpdated", (i) => {
		updateAccount(i);
	});

	main.on("readAllNotifications", () => {
		updateAccount({ hasUnreadNotification: false });
		postCloseNotificationsToSw({ kind: "readAllNotifications" });
	});

	main.on("readNotifications", (notificationIds: string[]) => {
		postCloseNotificationsToSw({
			kind: "readNotifications",
			notificationIds,
		});
	});

	main.on("unreadNotification", () => {
		updateAccount({ hasUnreadNotification: true });
	});

	main.on("unreadMention", () => {
		updateAccount({ hasUnreadMentions: true });
	});

	main.on("readAllUnreadMentions", () => {
		updateAccount({ hasUnreadMentions: false });
	});

	main.on("unreadSpecifiedNote", () => {
		updateAccount({ hasUnreadSpecifiedNotes: true });
	});

	main.on("readAllUnreadSpecifiedNotes", () => {
		updateAccount({ hasUnreadSpecifiedNotes: false });
	});

	main.on("readAllMessagingMessages", () => {
		updateAccount({ hasUnreadMessagingMessage: false });
		postCloseNotificationsToSw({ kind: "readAllMessagingMessages" });
	});

	main.on(
		"readAllMessagingMessagesOfARoom",
		(room: { userId?: string; groupId?: string }) => {
			postCloseNotificationsToSw({
				kind: "readAllMessagingMessagesOfARoom",
				room,
			});
		},
	);

	main.on("unreadMessagingMessage", () => {
		updateAccount({ hasUnreadMessagingMessage: true });
		sound.play("chatBg");
	});

	main.on("readAllAntennas", () => {
		updateAccount({ hasUnreadAntenna: false });
	});

	main.on("unreadAntenna", () => {
		updateAccount({ hasUnreadAntenna: true });
		// 種別ミュート時はアンテナ用サウンドも鳴らさない（notification ストリームとは別経路）
		if (!$i.mutingNotificationTypes.includes("unreadAntenna")) {
			sound.play("antenna");
		}
	});

	main.on("readAllAnnouncements", () => {
		updateAccount({ hasUnreadAnnouncement: false });
	});

	main.on("readAllChannels", () => {
		updateAccount({ hasUnreadChannel: false });
	});

	main.on("unreadChannel", () => {
		updateAccount({ hasUnreadChannel: true });
		sound.play("channel");
	});

	// トークンが再生成されたとき
	// このままではMisskeyが利用できないので強制的にサインアウトさせる
	main.on("myTokenRegenerated", () => {
		signout();
	});

	defaultStore.ready.then(() => {
		watch(
			() => defaultStore.state.developer,
			(v) => postDeveloperModeToSw(v),
			{ immediate: true },
		);
		watch(
			() =>
				[$i?.id, defaultStore.state.suppressPushWhenForeground] as const,
			([userId, suppress]) => {
				if (userId != null) {
					postSuppressPushWhenForegroundToSw(suppress, userId);
				}
			},
			{ immediate: true },
		);
		// 受信カウント + サーバー未読フラグに OS バッジを追従させる
		watch(
			() =>
				[
					$i?.id,
					$i?.hasUnreadNotification,
					$i?.hasUnreadMessagingMessage,
					$i?.hasUnreadMentions,
				] as const,
			() => updateAppBadgeFromAccount(),
			{ immediate: true },
		);
		setupAppBadgeOnAppOpen();
	});

	// 起動時: 未読通知が無ければ OS 通知センターを整合
	if ($i && !$i.hasUnreadNotification) {
		postCloseNotificationsToSw({ kind: "readAllNotifications" });
	}
	if ($i && !$i.hasUnreadMessagingMessage) {
		postCloseNotificationsToSw({ kind: "readAllMessagingMessages" });
	}
};

/**
 * 翻訳（locale）をキャッシュまたは fetch で確保し、i18n に反映する。
 * キャッシュが有効（localeVersion === v かつ locale が存在）なら fetch しない。
 *
 * @internal
 */
const ensureLocaleAndApply = async (): Promise<void> => {
	const v = localStorage.getItem("v") || version;
	const langKey = localStorage.getItem("lang") || "ja-JP";
	const cachedVersion = localStorage.getItem("localeVersion");
	const cachedLocale = localStorage.getItem("locale");

	let localeObj: Record<string, unknown>;

	if (cachedVersion === v && cachedLocale) {
		localeObj = JSON.parse(cachedLocale) as Record<string, unknown>;
	} else {
		try {
			const res = await fetch(`/assets/locales/${langKey}.${v}.json`);
			if (!res.ok) throw new Error(`locale fetch failed: ${res.status}`);
			const text = await res.text();
			localStorage.setItem("locale", text);
			localStorage.setItem("localeVersion", v);
			localeObj = JSON.parse(text) as Record<string, unknown>;
		} catch (e) {
			if (cachedLocale) {
				localeObj = JSON.parse(cachedLocale) as Record<string, unknown>;
			} else {
				throw e;
			}
		}
	}

	i18n.ts = localeObj as typeof i18n.ts;
};

const isFrontendLoginHealthMode = (): boolean =>
	window.__MK_HEALTH_FRONTEND_LOGIN__ === true;

/**
 * フロント監視モードで `instance` が空の場合に、参照されやすい最小値を補完する。
 *
 * @remarks
 * NOTE: 通常起動時は `fetchInstance()` で実値が入るため、この補完は実行しない。
 * NOTE: 監視ページでは `meta` を呼ばない方針のため、未設定参照による不要な例外を防ぐ目的で使う。
 *
 * @internal
 */
const ensureHealthModeInstanceFallback = () => {
	if (!isFrontendLoginHealthMode()) return;
	if (Object.keys(instance ?? {}).length > 0) return;

	// NOTE: 監視専用。通常画面では API の meta 応答で上書きされる前提。
	const fallbackInstance = {
		version,
		name: "Cluckey",
		privateMode: false,
		disableRegistration: false,
		disableLocalTimeline: false,
		disableRecommendedTimeline: false,
		disableGlobalTimeline: false,
		enableServiceWorker: false,
		emojis: [],
	};

	for (const [key, value] of Object.entries(fallbackInstance)) {
		(instance as Record<string, unknown>)[key] = value;
	}
};

// ＊＊＊ ここからメイン処理 ＊＊＊
(async () => {
	console.info(`Cluckey v${version}`);

	await runWithRetryWhileOpen(() => ensureLocaleAndApply(), 1000);

	// 壁紙同期は非必須機能のため、起動をブロックしない（失敗しても起動を継続する）
	initializeUserWallpaperSync().catch((err) => {
		console.warn("Failed to initialize wallpaper sync", err);
	});

	const minimumLoadPromise = defaultStore.ready.then(() =>
		defaultStore.state.longLoading ? wait(2200) : Promise.resolve(),
	);

	// タイムアウト用のタイマーをセット
	let intervalId: string | number | NodeJS.Timeout | undefined;
	let splashTextContent: string | null;
	const splashText = document.getElementById("splashText");

	const splashTimeout = setTimeout(() => {
		if (splashText) {
			splashTextContent = splashText.textContent;
		}
		intervalId = setInterval(() => {
			if (splashText) {
				if (!waitMessages.length && splashTextContent) {
					splashText.textContent = splashTextContent;
				} else {
					splashText.textContent = waitMessages.join("\n");
				}
			}
		}, 200);
	}, 7000);

	initializeViewport();

	//#region Set lang attr
	const html = document.documentElement;
	html.setAttribute("lang", lang || "ja-JP");
	//#endregion

	// NOTE: フロント監視ページでは未ログイン向けの API 呼び出しを抑止し、
	// init.ts の実行時エラー検知に集中する。
	if (isFrontendLoginHealthMode()) {
		await Promise.all([
			runWithRetryWhileOpen(() => initializeErrorLogging(), 1000),
			defaultStore.loaded,
		]);
		ensureHealthModeInstanceFallback();
	} else {
		// 設定の取得が完了するまでストップ（API/取得失敗時は1秒待って再試行し、画面を開いている間は成功するまで繰り返す）
		await Promise.all([
			runWithRetryWhileOpen(() => initializeErrorLogging(), 1000),
			runWithRetryWhileOpen(() => fetchUserAccount(), 1000),
			runWithRetryWhileOpen(() => initializeServiceWorkerAndFetchInstanceMeta(), 1000),
			defaultStore.loaded,
		]);
	}

	await initializeApp(minimumLoadPromise);

	if (splashTimeout) clearTimeout(splashTimeout);
	if (intervalId) clearInterval(intervalId);

	reactionPicker.init();

	versionCheck();

	// NOTE: この処理は必ず↑のクライアント更新時処理より後に来ること(テーマ再構築のため)
	initializeTheme();

	initializeCustomFont();

	initializeBlurEffect();

	initializeReloadDialog();

	initializeCssSnippets();

	initializePlugins();

	loadIosPwaSplash();

	const hotkeys = {
		d: (): void => {
			if (defaultStore.state.enableHotkeyDarkMode) {
				defaultStore.set("darkMode", !defaultStore.state.darkMode);
			}
		},
		s: search,
	};

	if ($i) {
		// only add post shortcuts if logged in
		hotkeys["p|n"] = post;

		if ($i.isDeleted) {
			alert({
				type: "warning",
				text: i18n.ts.accountDeletionInProgress,
			});
		}

		await initializeEmoji();

		await saveFailedQueueDatas();

		initializePowerMode();

		initializeHiddenIconUsers();

		checkUnlockDeveloperMode();

		processMiniSilenced();

		storeConfigMigration();

		let lastUsed = localStorage.getItem("lastUsed");
		if (!lastUsed && $i.lastActiveDate)
			lastUsed = new Date($i.lastActiveDate).valueOf().toString();
		if (lastUsed) {
			let lastUsedDate = Number.parseInt(lastUsed, 10);
			if (
				$i.lastActiveDate &&
				new Date($i.lastActiveDate).valueOf() > lastUsedDate
			) {
				lastUsedDate = new Date($i.lastActiveDate).valueOf();
			}
			if (Date.now() - lastUsedDate < 1000 * 60 * 60 * 66) {
				autoSaveConfig();
			}
			showLastUsedToast(Date.now() - lastUsedDate);
		}
		localStorage.setItem("lastUsed", Date.now().toString());

		if ("Notification" in window) {
			// 許可を得ていなかったらリクエスト
			if (Notification.permission === "default") {
				Notification.requestPermission();
			}
		}

		await showLocalPostsTutorial();

		await showInviteTutorial();

		await showMultiReactionTutorial();

		postSleepModeCancel();

		initializeStream();
	}

	// shortcut
	document.addEventListener("keydown", makeHotkey(hotkeys));
})();
