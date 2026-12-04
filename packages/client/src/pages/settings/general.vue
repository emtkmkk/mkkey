<template>
	<div class="_formRoot">
		<FormSelect data-setting-key="lang" v-model="lang" class="_formBlock">
			<template #label>{{ i18n.ts.uiLanguage }}</template>
			<option v-for="x in langs" :key="x[0]" :value="x[0]">
				{{ x[1] }}
			</option>
		</FormSelect>

		<FormSwitch data-setting-key="showAds" v-model="showAds" class="_formBlock">{{
			i18n.ts.showAds
		}}</FormSwitch>

		<FormSwitch data-setting-key="showMiniUpdates"
			v-if="developer"
			v-model="showMiniUpdates"
			class="_formBlock"
			>{{ i18n.ts.showMiniUpdates
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span></FormSwitch
		>

		<FormSwitch data-setting-key="showAdminUpdates"
			v-if="$i?.isAdmin"
			v-model="showAdminUpdates"
			class="_formBlock"
			>{{ i18n.ts.showAdminUpdates }}</FormSwitch
		>

		<FormSwitch data-setting-key="showMkkeySettingTips" v-model="showMkkeySettingTips" class="_formBlock"
			>{{ i18n.ts.showMkkeySettingTips
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span></FormSwitch
		>

		<FormSwitch data-setting-label="developerOption" data-setting-key="developer"
			v-if="defaultStore.state.unlockDeveloperSettings"
			v-model="developer"
			class="_formBlock"
			>{{ i18n.ts.developerOption
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span
			><template #caption>{{
				i18n.ts.developerOptionDescription
			}}</template></FormSwitch
		>

		<FormLink to="/settings/deck" class="_formBlock">{{
			i18n.ts.deck
		}}</FormLink>

		<FormLink to="/settings/custom-katex-macro" class="_formBlock"
			><template #icon><i class="ph-radical ph-bold ph-lg"></i></template
			>{{ i18n.ts.customKaTeXMacro }}</FormLink
		>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 言語、広告、開発者向け表示などの一般設定を管理するページ。
 *
 * @remarks
 * 設定検索は各操作部品の `data-setting-key` を使って、該当項目へ移動し強調する。
 *
 * @see {@link defaultStore}
 * @internal
 */
import { computed, ref, watch } from "vue";
import { $i } from "@/account";
import FormInput from "@/components/form/input.vue";
import FormSwitch from "@/components/form/switch.vue";
import FormSelect from "@/components/form/select.vue";
import FormRadios from "@/components/form/radios.vue";
import FormRange from "@/components/form/range.vue";
import FormSection from "@/components/form/section.vue";
import FormLink from "@/components/form/link.vue";
import MkLink from "@/components/MkLink.vue";
import { ui, langs } from "@/config";
import { defaultStore } from "@/store";
import * as os from "@/os";
import { unisonReload } from "@/scripts/unison-reload";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import { useIsMobile } from "@/scripts/use-is-mobile";

const DESKTOP_THRESHOLD = 1100;

const isDesktop = ref(window.innerWidth >= DESKTOP_THRESHOLD);
const isMobile = useIsMobile();

const lang = ref(localStorage.getItem("lang"));

const showAds = computed(defaultStore.makeGetterSetter("showAds"));

const showAdminUpdates = computed(
	defaultStore.makeGetterSetter("showAdminUpdates")
);

const showMiniUpdates = computed(
	defaultStore.makeGetterSetter("showMiniUpdates")
);

async function reloadAsk() {
	const { canceled } = await os.confirm({
		type: "info",
		text: i18n.ts.reloadToApplySetting,
	});
	if (canceled) return;

	unisonReload();
}

const developer = computed(defaultStore.makeGetterSetter("developer"));
const showMkkeySettingTips = computed(
	defaultStore.makeGetterSetter("showMkkeySettingTips")
);

watch(lang, () => {
	localStorage.setItem("lang", lang.value as string);
	localStorage.removeItem("locale");
});

watch(
	[lang, showAds, showMiniUpdates, showAdminUpdates],
	async () => {
		await reloadAsk();
	}
);

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.general,
	icon: "ph-gear-six ph-bold ph-lg",
});
</script>
