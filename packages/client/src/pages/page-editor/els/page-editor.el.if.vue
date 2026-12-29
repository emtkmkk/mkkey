<template>
	<XContainer :draggable="true" @remove="() => $emit('remove')">
		<template #header
			><i class="ph-question ph-bold ph-lg"></i>
			{{ i18n.ts._pages.blocks.if }}</template
		>

		<section class="romcojzs">
			<MkSelect v-model="value.var" :disabled="readonly">
				<template #label>{{
					i18n.ts._pages.blocks._if.variable
				}}</template>
				<option
					v-for="v in hpml.getVarsByType('boolean')"
					:value="v.name"
				>
					{{ v.name }}
				</option>
				<optgroup :label="i18n.ts._pages.script.pageVariables">
					<option
						v-for="v in hpml.getPageVarsByType('boolean')"
						:value="v"
					>
						{{ v }}
					</option>
				</optgroup>
				<optgroup :label="i18n.ts._pages.script.enviromentVariables">
					<option
						v-for="v in hpml.getEnvVarsByType('boolean')"
						:value="v"
					>
						{{ v }}
					</option>
				</optgroup>
			</MkSelect>

			<XBlocks
				v-model="value.children"
				class="children"
				:hpml="hpml"
				:readonly="readonly"
			/>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * IF（変数が真のときだけ表示する内容）の編集欄。
 *
 * @internal
 */
import { defineAsyncComponent, inject } from "vue";
import XContainer from "../page-editor.container.vue";
import MkSelect from "@/components/form/select.vue";
import { i18n } from "@/i18n";

const XBlocks = defineAsyncComponent(() => import("../page-editor.blocks.vue"));

/** ソース閲覧時は子ブロックの編集を抑止する */
const readonly = inject("readonly", false);

const props = defineProps<{
	value: any;
	hpml: any;
}>();

// 以前の編集画面で追加された直後の IF など、children を持たないデータに備える
props.value.children ??= [];
</script>

<style lang="scss" scoped>
.romcojzs {
	padding: 0 1rem 1rem 1rem;
}
</style>
