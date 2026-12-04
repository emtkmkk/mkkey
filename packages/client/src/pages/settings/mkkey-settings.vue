<template>
	<div class="_formRoot">
		<div class="query">
			<MkInput
				v-model="q"
				debounce
				class=""
				:placeholder="i18n.ts.search"
			>
				<template #prefix
					><i class="ph-magnifying-glass ph-bold ph-lg"></i
				></template>
			</MkInput>
		</div>
		<FormSwitch v-model="notSetOnly" class="_formBlock">
			{{ i18n.ts.notSetOnly }}
		</FormSwitch>
		<FormSwitch data-setting-key="dontShowNotSet"
			v-if="!notSetOnly"
			v-model="dontShowNotSet"
			class="_formBlock"
		>
			{{ i18n.ts.dontShowNotSet }}
		</FormSwitch>
		<MkButton
			v-if="allConfigured && notSetOnly"
			inline
			@click="changeUnlockDeveloperSettings"
			>{{ "？" }}</MkButton
		>
		<div v-for="item in items" :key="item.id" class="result _formBlock">
			<FormLink :to="item.to" class="link">
				<template v-if="item.key == null" #icon
					><i class="ph-folder-simple ph-bold ph-lg"></i
				></template>
				<span
					v-if="
						!notSetOnly &&
						!dontShowNotSet &&
						item.storeKey &&
						defaultStore.isDefault(item.key)
					"
					style="
						margin-left: 0;
						margin-right: 0.5em;
						vertical-align: baseline;
					"
					class="_beta"
					>{{ i18n.ts.notSet }}</span
				>{{ item.name }}
				<template #suffix
					><MkTime
						v-if="item.createdAt"
						:time="new Date(item.createdAt)"
						mode="relative"
						dateOnly
					/>
					<span v-else>{{ item.pageTitle }}</span></template
				>
			</FormLink>
			<button
				v-tooltip="i18n.ts.copySettingLink"
				class="copy _button"
				:aria-label="i18n.ts.copySettingLink"
				@click="copySettingLink(item.page, item.key ?? undefined)"
			>
				<i class="ph-link-simple ph-bold ph-lg"></i>
			</button>
		</div>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 設定項目を検索し、各設定ページへ案内するページ。検索語が無いときは、もこきーで追加された設定を新しい順に出す。
 *
 * @remarks
 * 検索の対象は、ビルド時に設定画面の `data-setting-key` から作った一覧（`virtual:setting-index`）と、
 * {@link defaultStore} の設定、設定のページそのもの。新しい項目に `data-setting-key` を付ければ自動で検索に入る。
 * 結果を開くと、設定画面（`index.vue`）が `?setting=` を読んで該当項目へ移動し強調する。
 * 各結果の横のボタンで、その設定へのリンクをコピーできる（設定の場所を人に案内する用。iOS でも使えるようボタンにしている）。
 *
 * @see {@link defaultStore}
 * @internal
 */
import { ref, unref, computed, defineAsyncComponent } from "vue";
import FormSwitch from "@/components/form/switch.vue";
import FormLink from "@/components/form/link.vue";
import MkButton from "@/components/MkButton.vue";
import MkInput from "@/components/form/input.vue";
import * as os from "@/os";
import { popup, toast } from "@/os";
import { defaultStore } from "@/store";
import { $i } from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import { copySettingLink } from "@/scripts/setting-link";
import {
	settingEntryDisplayName,
	settingIndexEntries,
	settingPages,
	settingPageTitle,
} from "@/scripts/setting-index";

const q = $ref("");

const dontShowNotSet = computed(
	defaultStore.makeGetterSetter("dontShowNotSet")
);

//#region 検索

/**
 * 検索結果の 1 件
 *
 * @remarks
 * - `key` が null のものは、設定ページそのもの（「セキュリティ」など）
 * - `storeKey` は {@link defaultStore} の設定か（未設定ラベル・「未設定のみ」の判定に使う）
 * @internal
 */
type SearchItem = {
	/** 一覧の中で重ならない ID */
	id: string;
	/** 移動先（`/settings/〇〇?setting=キー`） */
	to: string;
	/** 設定ページのパス */
	page: string;
	/** 設定キー（ページそのものは null） */
	key: string | null;
	/** 表示する名前 */
	name: string;
	/** 設定ページの名前 */
	pageTitle: string;
	/** {@link defaultStore} の設定か */
	storeKey: boolean;
	/** もこきーで追加された日（{@link defaultStore} の `createdAt`） */
	createdAt?: string;
};

/**
 * 検索の対象すべて
 *
 * @remarks
 * 次を合わせたもの（同じページ・同じ名前のものは先の方だけ）。
 * 1. ビルド時に設定画面の `data-setting-key` から作った一覧（{@link settingIndexEntries}）
 * 2. 1 に無い {@link defaultStore} の設定のうち、`page` と同名の言語のキーがあるもの（今までの検索対象）
 * 3. 設定のページそのもの
 * @internal
 */
const allItems: SearchItem[] = (() => {
	const out: SearchItem[] = [];
	const seen = new Set<string>();
	const push = (item: Omit<SearchItem, "id" | "pageTitle">) => {
		const id = `${item.page}#${item.key ?? ""}#${item.name}`;
		const dedupe = `${item.page}#${item.name}`;
		if (seen.has(dedupe)) return;
		seen.add(dedupe);
		out.push({ ...item, id, pageTitle: settingPageTitle(item.page) ?? "" });
	};
	const indexedKeys = new Set<string>();
	for (const e of settingIndexEntries) {
		indexedKeys.add(e.key);
		const def = defaultStore.def[e.key] as { createdAt?: string } | undefined;
		push({
			to: `${e.page}?setting=${encodeURIComponent(e.key)}`,
			page: e.page,
			key: e.key,
			name: settingEntryDisplayName(e),
			storeKey: def != null,
			createdAt: def?.createdAt,
		});
	}
	for (const key of Object.keys(defaultStore.def)) {
		const def = defaultStore.def[key] as { page?: string; createdAt?: string };
		const label = (i18n.ts as Record<string, unknown>)[key];
		if (indexedKeys.has(key) || !def.page || typeof label !== "string") continue;
		push({
			to: `/settings/${def.page}?setting=${encodeURIComponent(key)}`,
			page: `/settings/${def.page}`,
			key,
			name: label,
			storeKey: true,
			createdAt: def.createdAt,
		});
	}
	for (const pageInfo of settingPages()) {
		push({
			to: pageInfo.path,
			page: pageInfo.path,
			key: null,
			name: pageInfo.title,
			storeKey: false,
		});
	}
	return out;
})();

/**
 * 検索語に合うか
 *
 * @param item - 検索結果の候補
 * @param query - 検索語（小文字にしたもの）
 * @returns 合えば true
 * @internal
 */
function matchesQuery(item: SearchItem, query: string): boolean {
	return (
		item.name.toLowerCase().includes(query) ||
		(item.key?.toLowerCase().includes(query) ?? false)
	);
}

/**
 * 表示する検索結果
 *
 * @remarks
 * - 検索語が無いときは、今までどおり「もこきーで追加された設定」（`createdAt` のあるもの）を新しい順に出す
 * - 「未設定のみ」のときは {@link defaultStore} の設定で、初期値のままのものだけ
 * - 検索語があるときは名前の短い順（短いほど検索語に近い）
 * @internal
 */
const items = computed(() => {
	const query = q.trim().toLowerCase();
	return allItems
		.filter((x) => query || x.createdAt)
		.filter((x) => !notSetOnly.value || (x.storeKey && defaultStore.isDefault(x.key)))
		.filter((x) => !query || matchesQuery(x, query))
		.sort((a, b) => {
			if (query) {
				if (a.name.length !== b.name.length) return a.name.length - b.name.length;
			}
			if (a.createdAt === b.createdAt) {
				return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
			}
			if (a.createdAt == null) return 1;
			if (b.createdAt == null) return -1;
			return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
		});
});

//#endregion

const unlockDeveloperSettings = computed(
	defaultStore.makeGetterSetter("unlockDeveloperSettings")
);

// NOTE: 検索語が無いときの一覧（もこきーで追加された設定）がすべて設定済みか
const allConfigured = !allItems.some(
	(x) => x.createdAt && x.storeKey && defaultStore.isDefault(x.key),
);

const notSetOnly = ref(!unref(dontShowNotSet) && !allConfigured);

function changeUnlockDeveloperSettings() {
	if (unlockDeveloperSettings.value) {
		toast("既に設定 > 色々に項目が追加されています。");
	} else {
		unlockDeveloperSettings.value = true;
		toast("設定 > 色々にて項目が追加されました！");
	}
}

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.mkkeySettings,
	icon: "ph-list-plus ph-bold ph-lg",
});
</script>

<style lang="scss" scoped>
.query {
	background: var(--bg);
	padding: 1rem;
}

/* 結果のリンクと、リンクをコピーするボタンを横に並べる */
.result {
	display: flex;
	align-items: stretch;
	gap: 0.5rem;

	> .link {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	> .copy {
		flex-shrink: 0;
		width: 2.75rem;
		border-radius: 0.375rem;
		background: var(--buttonBg);
		color: var(--fg);

		&:hover {
			background: var(--buttonHoverBg);
		}
	}
}
</style>
