<template>
	<div class="_formRoot rsljpzjq">
		<div data-setting-label="ライト / ダーク" data-setting-key="darkMode" v-adaptive-border class="rfqxtzch _panel _formBlock">
			<div class="toggle">
				<div class="toggleWrapper">
					<input
						id="dn"
						v-model="darkMode"
						type="checkbox"
						class="dn"
					/>
					<label for="dn" class="toggle">
						<span class="before">{{ i18n.ts.light }}</span>
						<span class="after">{{ i18n.ts.dark }}</span>
						<span class="toggle__handler">
							<span class="crater crater--1"></span>
							<span class="crater crater--2"></span>
							<span class="crater crater--3"></span>
						</span>
						<span class="star star--1"></span>
						<span class="star star--2"></span>
						<span class="star star--3"></span>
						<span class="star star--4"></span>
						<span class="star star--5"></span>
						<span class="star star--6"></span>
					</label>
				</div>
			</div>
			<div class="sync">
				<FormSwitch data-setting-key="syncDeviceDarkMode" v-model="syncDeviceDarkMode">{{
					i18n.ts.syncDeviceDarkMode
				}}</FormSwitch>
				<FormSwitch data-setting-key="enableHotkeyDarkMode" v-model="enableHotkeyDarkMode">{{
					i18n.ts.enableHotkeyDarkMode
				}}</FormSwitch>
			</div>
		</div>

		<div class="selects _formBlock">
			<FormSelect data-setting-key="lightThemeId" v-model="lightThemeId" large class="select">
				<template #label>{{ i18n.ts.themeForLightMode }}</template>
				<template #prefix
					><i class="ph-sun ph-bold ph-lg"></i
				></template>
				<option
					v-if="instanceLightTheme"
					:key="'instance:' + instanceLightTheme.id"
					:value="instanceLightTheme.id"
				>
					{{ instanceLightTheme.name }}
				</option>
				<optgroup
					v-if="installedLightThemes.length > 0"
					:label="i18n.ts._theme.installedThemes"
				>
					<option
						v-for="x in installedLightThemes"
						:key="'installed:' + x.id"
						:value="x.id"
					>
						{{ x.name }}
					</option>
				</optgroup>
				<optgroup :label="i18n.ts._theme.builtinThemes">
					<option
						v-for="x in builtinLightThemes"
						:key="'builtin:' + x.id"
						:value="x.id"
					>
						{{ x.name }}
					</option>
				</optgroup>
			</FormSelect>
			<FormSelect data-setting-key="darkThemeId" v-model="darkThemeId" large class="select">
				<template #label>{{ i18n.ts.themeForDarkMode }}</template>
				<template #prefix
					><i class="ph-moon ph-bold ph-lg"></i
				></template>
				<option
					v-if="instanceDarkTheme"
					:key="'instance:' + instanceDarkTheme.id"
					:value="instanceDarkTheme.id"
				>
					{{ instanceDarkTheme.name }}
				</option>
				<optgroup
					v-if="installedDarkThemes.length > 0"
					:label="i18n.ts._theme.installedThemes"
				>
					<option
						v-for="x in installedDarkThemes"
						:key="'installed:' + x.id"
						:value="x.id"
					>
						{{ x.name }}
					</option>
				</optgroup>
				<optgroup :label="i18n.ts._theme.builtinThemes">
					<option
						v-for="x in builtinDarkThemes"
						:key="'builtin:' + x.id"
						:value="x.id"
					>
						{{ x.name }}
					</option>
				</optgroup>
			</FormSelect>
		</div>

		<FormSection>
			<div class="_formLinksGrid">
				<FormLink data-setting-key="themeManage" to="/settings/theme/manage"
					><template #icon
						><i
							class="ph-folder-notch-open ph-bold ph-lg"
						></i></template
					>{{ i18n.ts._theme.manage
					}}<template #suffix>{{ themesCount }}</template></FormLink
				>
				<FormLink to="https://assets.misskey.io/theme/list" external
					><template #icon
						><i class="ph-planet ph-bold ph-lg"></i></template
					>{{ i18n.ts._theme.explore }}</FormLink
				>
				<FormLink data-setting-key="themeInstall" to="/settings/theme/install"
					><template #icon
						><i
							class="ph-download-simple ph-bold ph-lg"
						></i></template
					>{{ i18n.ts._theme.install }}</FormLink
				>
				<FormLink data-setting-key="themeMake" to="/settings/theme/editor"
					><template #icon
						><i
							class="ph-paint-brush-broad ph-bold ph-lg"
						></i></template
					>{{ i18n.ts._theme.make }}</FormLink
				>
			</div>
		</FormSection>

		<FormButton data-setting-key="setWallpaper" inline class="_formBlock" @click="setWallpaper">{{
			i18n.ts.setWallpaper
		}}</FormButton>
		<FormSection data-setting-key="wallpaper" v-if="wallpapers.length" class="wallpaperGallerySection">
			<template #label>{{ i18n.ts.wallpaper }}</template>
			<div class="wallpaperGallery">
				<div
					v-for="(wallpaper, index) in wallpapers"
					:key="wallpaper.url + index"
					class="wallpaperCard"
				>
					<button
						type="button"
						class="wallpaperPreview"
						:style="{ backgroundImage: `url('${wallpaper.url}')` }"
						@click="previewWallpaper(wallpaper.url)"
					>
						<span class="wallpaperBadge">#{{ index + 1 }}</span>
					</button>
					<div class="wallpaperActions">
						<FormSwitch
							:modelValue="wallpaper.synced"
							class="wallpaperSyncToggle"
							@update:modelValue="
								toggleWallpaperSync(wallpaper.url, $event)
							"
						>
							{{ i18n.ts.syncWallpaper }}
						</FormSwitch>
						<FormButton
							inline
							class="removeButton"
							@click="removeWallpaper(wallpaper.url)"
						>{{ i18n.ts.removeWallpaper }}</FormButton>
					</div>
				</div>
			</div>
		</FormSection>
                <FormButton
                        v-if="reloadFlg"
                        primary
                        inline
                        class="_formBlock"
			style="margin-left: 2em"
			@click="reloadWindow"
			>{{ i18n.ts.reload }}</FormButton
		>

        </div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 配色テーマ、ダークモード、壁紙を管理するページ。
 *
 * @remarks
 * 設定検索は各操作部品の `data-setting-key` を使って、該当項目へ移動し強調する。
 *
 * @see {@link defaultStore}
 * @internal
 */
import { computed, onActivated, ref, watch } from "vue";
import JSON5 from "json5";
import FormSwitch from "@/components/form/switch.vue";
import FormSelect from "@/components/form/select.vue";
import FormSection from "@/components/form/section.vue";
import FormLink from "@/components/form/link.vue";
import FormButton from "@/components/MkButton.vue";
import type { WallpaperEntry } from "@/scripts/wallpaper-sync";
import { getBuiltinThemesRef } from "@/scripts/theme";
import { selectFiles } from "@/scripts/select-file";
import { isDeviceDarkmode } from "@/scripts/is-device-darkmode";
import { ColdDeviceStorage, defaultStore } from "@/store";
import { i18n } from "@/i18n";
import { instance } from "@/instance";
import { uniqueBy } from "@/scripts/array";
import { fetchThemes, getThemes } from "@/theme-store";
import { definePageMetadata } from "@/scripts/page-metadata";
import { openImageViewer } from "@/scripts/open-image-viewer";
import {
	addWallpaperEntries,
	loadWallpaperEntries,
	removeWallpaperEntry,
	setWallpaperEntrySyncState,
} from "@/scripts/wallpaper-sync";

const installedThemes = ref(getThemes());
const builtinThemes = getBuiltinThemesRef();

const instanceDarkTheme = computed(() =>
	instance.defaultDarkTheme ? JSON5.parse(instance.defaultDarkTheme) : null
);
const installedDarkThemes = computed(() =>
	installedThemes.value.filter((t) => t.base === "dark" || t.kind === "dark")
);
const builtinDarkThemes = computed(() =>
	builtinThemes.value.filter((t) => t.base === "dark" || t.kind === "dark")
);
const instanceLightTheme = computed(() =>
	instance.defaultLightTheme ? JSON5.parse(instance.defaultLightTheme) : null
);
const installedLightThemes = computed(() =>
	installedThemes.value.filter(
		(t) => t.base === "light" || t.kind === "light"
	)
);
const builtinLightThemes = computed(() =>
	builtinThemes.value.filter((t) => t.base === "light" || t.kind === "light")
);
const themes = computed(() =>
	uniqueBy(
		[
			instanceDarkTheme.value,
			instanceLightTheme.value,
			...builtinThemes.value,
			...installedThemes.value,
		].filter((x) => x != null),
		(theme) => theme.id
	)
);

const darkTheme = ColdDeviceStorage.ref("darkTheme");
const darkThemeId = computed({
	get() {
		return darkTheme.value.id;
	},
	set(id) {
		const t = themes.value.find((x) => x.id === id);
		if (t) {
			// テーマエディタでテーマを作成したときなどは、themesに反映されないため undefined になる
			ColdDeviceStorage.set("darkTheme", t);
		}
	},
});
const lightTheme = ColdDeviceStorage.ref("lightTheme");
const lightThemeId = computed({
	get() {
		return lightTheme.value.id;
	},
	set(id) {
		const t = themes.value.find((x) => x.id === id);
		if (t) {
			// テーマエディタでテーマを作成したときなどは、themesに反映されないため undefined になる
			ColdDeviceStorage.set("lightTheme", t);
		}
	},
});
const darkMode = computed(defaultStore.makeGetterSetter("darkMode"));
const syncDeviceDarkMode = computed(
	ColdDeviceStorage.makeGetterSetter("syncDeviceDarkMode")
);
const enableHotkeyDarkMode = computed(
	defaultStore.makeGetterSetter("enableHotkeyDarkMode")
);
const wallpapers = ref<WallpaperEntry[]>([]);
const themesCount = installedThemes.value.length;

const reloadFlg = ref(false);

watch(syncDeviceDarkMode, () => {
	if (syncDeviceDarkMode.value) {
		defaultStore.set("darkMode", isDeviceDarkmode());
	}
});

onActivated(() => {
	fetchThemes().then(() => {
		installedThemes.value = getThemes();
	});
	void loadWallpapers();
});

fetchThemes().then(() => {
	installedThemes.value = getThemes();
});

void loadWallpapers();

function reloadWindow() {
	location.reload();
}

async function loadWallpapers() {
	wallpapers.value = await loadWallpaperEntries();
}

async function toggleWallpaperSync(url: string, value: boolean) {
	wallpapers.value = await setWallpaperEntrySyncState(url, value);
	reloadFlg.value = true;
}

async function previewWallpaper(wallpaper: string) {
	if (defaultStore.state.imageNewTab) {
		window.open(wallpaper);
		return;
	}

	await openImageViewer(wallpaper);
}

function setWallpaper(event) {
	selectFiles(
		event.currentTarget ?? event.target,
		null,
		false,
		undefined,
		"wallpaper",
	).then(async (files) => {
		wallpapers.value = await addWallpaperEntries(files.map((file) => file.url));
		reloadFlg.value = true;
	});
}

async function removeWallpaper(url: string) {
	wallpapers.value = await removeWallpaperEntry(url);
	reloadFlg.value = true;
}

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.theme,
	icon: "ph-palette ph-bold ph-lg",
});
</script>

<style lang="scss" scoped>
.rfqxtzch {
        border-radius: 0.375rem;

        > .toggle {
		position: relative;
		padding: 1.625rem 0;
		text-align: center;

		&.disabled {
			opacity: 0.7;

			&,
			* {
				cursor: not-allowed !important;
			}
		}

		> .toggleWrapper {
			display: inline-block;
			text-align: left;
			padding: 0 6.25rem;
			vertical-align: bottom;

			input {
				position: absolute;
				left: -99em;
			}

			&:focus-within > .toggle {
				outline: auto;
			}
		}

		.toggle {
			cursor: pointer;
			display: inline-block;
			position: relative;
			width: 5.625rem;
			height: 3.125rem;
			background-color: #83d8ff;
			border-radius: calc(5.625rem - 0.375rem);
			transition: background-color 200ms
				cubic-bezier(0.445, 0.05, 0.55, 0.95) !important;

			> .before,
			> .after {
				position: absolute;
				top: 0.9375rem;
				transition: color 1s ease;
			}

			> .before {
				left: -4.375rem;
				color: var(--accent);
			}

			> .after {
				right: -4.25rem;
				color: var(--fg);
			}
		}

		.toggle__handler {
			display: inline-block;
			position: relative;
			z-index: 1;
			top: 0.1875rem;
			left: 0.1875rem;
			width: calc(3.125rem - 0.375rem);
			height: calc(3.125rem - 0.375rem);
			background-color: #ffcf96;
			border-radius: 3.125rem;
			box-shadow: 0 0.125rem 0.375rem rgba(0, 0, 0, 0.3);
			transition: all 400ms cubic-bezier(0.68, -0.55, 0.265, 1.55) !important;
			transform: rotate(-45deg);

			.crater {
				position: absolute;
				background-color: #e8cda5;
				opacity: 0;
				transition: opacity 200ms ease-in-out !important;
				border-radius: 100%;
			}

			.crater--1 {
				top: 1.125rem;
				left: 0.625rem;
				width: 0.25rem;
				height: 0.25rem;
			}

			.crater--2 {
				top: 1.75rem;
				left: 1.375rem;
				width: 0.375rem;
				height: 0.375rem;
			}

			.crater--3 {
				top: 0.625rem;
				left: 1.5625rem;
				width: 0.5rem;
				height: 0.5rem;
			}
		}

		.star {
			position: absolute;
			background-color: #ffffff;
			transition: all 300ms cubic-bezier(0.445, 0.05, 0.55, 0.95) !important;
			border-radius: 50%;
		}

		.star--1 {
			top: 0.625rem;
			left: 2.1875rem;
			z-index: 0;
			width: 1.875rem;
			height: 0.1875rem;
		}

		.star--2 {
			top: 1.125rem;
			left: 1.75rem;
			z-index: 1;
			width: 1.875rem;
			height: 0.1875rem;
		}

		.star--3 {
			top: 1.6875rem;
			left: 2.5rem;
			z-index: 0;
			width: 1.875rem;
			height: 0.1875rem;
		}

		.star--4,
		.star--5,
		.star--6 {
			opacity: 0;
			transition: all 300ms 0 cubic-bezier(0.445, 0.05, 0.55, 0.95) !important;
		}

		.star--4 {
			top: 1rem;
			left: 0.6875rem;
			z-index: 0;
			width: 0.125rem;
			height: 0.125rem;
			transform: translate3d(0.1875rem, 0, 0);
		}

		.star--5 {
			top: 2rem;
			left: 1.0625rem;
			z-index: 0;
			width: 0.1875rem;
			height: 0.1875rem;
			transform: translate3d(0.1875rem, 0, 0);
		}

		.star--6 {
			top: 2.25rem;
			left: 1.75rem;
			z-index: 0;
			width: 0.125rem;
			height: 0.125rem;
			transform: translate3d(0.1875rem, 0, 0);
		}

		input:checked {
			+ .toggle {
				background-color: #749dd6;

				> .before {
					color: var(--fg);
				}

				> .after {
					color: var(--accent);
				}

				.toggle__handler {
					background-color: #ffe5b5;
					transform: translate3d(2.5rem, 0, 0) rotate(0);

					.crater {
						opacity: 1;
					}
				}

				.star--1 {
					width: 0.125rem;
					height: 0.125rem;
				}

				.star--2 {
					width: 0.25rem;
					height: 0.25rem;
					transform: translate3d(-0.3125rem, 0, 0);
				}

				.star--3 {
					width: 0.125rem;
					height: 0.125rem;
					transform: translate3d(-0.4375rem, 0, 0);
				}

				.star--4,
				.star--5,
				.star--6 {
					opacity: 1;
					transform: translate3d(0, 0, 0);
				}

				.star--4 {
					transition: all 300ms 200ms
						cubic-bezier(0.445, 0.05, 0.55, 0.95) !important;
				}

				.star--5 {
					transition: all 300ms 300ms
						cubic-bezier(0.445, 0.05, 0.55, 0.95) !important;
				}

				.star--6 {
					transition: all 300ms 400ms
						cubic-bezier(0.445, 0.05, 0.55, 0.95) !important;
				}
			}
		}
	}
	> .sync {
		padding: 0.875rem 1rem;
		border-top: solid 0.03125rem var(--divider);
	}
}

.rsljpzjq {
	> .selects {
		display: flex;
		gap: 1.5em var(--margin);
		flex-wrap: wrap;

		> .select {
			flex: 1;
			min-width: 17.5rem;
		}
	}
}

.wallpaperGallerySection {
        margin-top: 1.5rem;
}

.wallpaperGallery {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
        gap: 1.25rem;
}

.wallpaperCard {
        background: var(--panel);
        border-radius: 0.75rem;
        box-shadow: 0 0.25rem 1.5rem rgba(0, 0, 0, 0.08);
        padding: 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        border: solid 0.0625rem var(--divider);
}

.wallpaperPreview {
	position: relative;
	width: 100%;
	padding-top: 56.25%;
	border-radius: 0.625rem;
	background-size: cover;
	background-position: center;
	overflow: hidden;
	border: none;
	cursor: pointer;
}

.wallpaperBadge {
        position: absolute;
        left: 0.75rem;
        top: 0.75rem;
        background: rgba(0, 0, 0, 0.55);
        color: #fff;
        font-size: 0.75rem;
        font-weight: 600;
        padding: 0.25rem 0.5rem;
        border-radius: 999px;
        letter-spacing: 0.05em;
}

.wallpaperActions {
        display: flex;
        align-items: center;
        gap: 0.75rem;
}

.wallpaperSyncToggle {
        flex: 1;
}

.removeButton {
        margin-left: auto;
}

@media (max-width: 600px) {
        .wallpaperGallery {
                grid-template-columns: 1fr;
        }

        .wallpaperCard {
                padding: 0.75rem;
        }
}
</style>
