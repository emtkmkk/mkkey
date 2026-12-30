<template>
	<MkA
		v-if="visible"
		:class="$style.root"
		to="/my/year-review"
		@click="hide(year!)"
	>
		<i class="ph-confetti ph-bold"></i>
		<span>{{ i18n.t("_yearReview.heading", { year }) }}</span>
		<i class="ph-caret-right ph-bold"></i>
	</MkA>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 大晦日だけ画面の上部に出す、「今年の振り返り」へのリンク。
 *
 * @remarks
 * - 太さはステータスバーの「普通」に合わせる。
 * - 振り返りを作った人と、このリンクを押した人には出さない。メニューなどからページを開いただけの
 *   人には出す。アカウントの設定（`yearReviewLinkHiddenYear`）に残すので、別の端末でも同じになる。
 * - 大晦日より前に作った人には記録が無いので、集計結果が残っているかを API で確かめる。
 *   確かめ終わるまでは出さない。
 * - 開いたままの画面でも日付に合わせて出し消しするため、1 分ごとに日付を見る。
 *
 * @see {@link getYearReviewLinkYear}
 * @internal
 */
import { computed, ref, watch } from "vue";
import { $i } from "@/account";
import { i18n } from "@/i18n";
import * as os from "@/os";
import { useInterval } from "@/scripts/use-interval";
import { getYearReviewLinkYear } from "@/scripts/year-review-period";
import type { YearReviewResponse } from "@/scripts/year-review-types";
import { defaultStore } from "@/store";

/** リンクを出す年。出さない日は null */
const year = ref(getYearReviewLinkYear());
/** 作成済みかどうかを確かめ終えたか */
const checked = ref(false);

const visible = computed(
	() =>
		$i != null &&
		year.value != null &&
		checked.value &&
		defaultStore.reactiveState.yearReviewLinkHiddenYear.value !== year.value,
);

/** このアカウントには、その年のリンクをもう出さないようにする */
function hide(hiddenYear: number) {
	defaultStore.set("yearReviewLinkHiddenYear", hiddenYear);
}

useInterval(
	() => {
		year.value = getYearReviewLinkYear();
	},
	60 * 1000,
	{ immediate: false, afterMounted: true },
);

watch(
	year,
	async () => {
		if ($i == null || year.value == null) return;
		await defaultStore.loaded;
		if (defaultStore.state.yearReviewLinkHiddenYear !== year.value) {
			try {
				const res = (await os.api("i/year-review", {})) as YearReviewResponse;
				if (res.review != null || res.processing) {
					hide(res.year);
				}
			} catch {
				// 確かめられないだけなので、まだ作っていない人として扱う
			}
		}
		checked.value = true;
	},
	{ immediate: true },
);
</script>

<style lang="scss" module>
.root {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 0.5em;
	height: 1.5rem;
	padding: 0 0.625rem;
	font-size: 0.8rem;
	font-weight: bold;
	line-height: 1.5rem;
	white-space: nowrap;
	color: var(--fgOnAccent);
	background: var(--accent);

	&:hover {
		text-decoration: none;
		background: var(--accentLighten);
	}
}
</style>
