<template>
	<XContainer type="if" :draggable="true" @remove="() => $emit('remove')">
		<section class="_formRoot page-editor-form">
			<MkSelect
				class="_formBlock"
				v-model="value.var"
				:disabled="readonly"
			>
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

defineProps<{
	value: any;
	hpml: any;
}>();
</script>
