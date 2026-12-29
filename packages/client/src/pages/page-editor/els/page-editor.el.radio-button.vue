<template>
	<XContainer
		type="radioButton"
		:draggable="true"
		@remove="() => $emit('remove')"
	>
		<section class="_formRoot page-editor-form">
			<MkInput class="_formBlock" v-model="value.name"
				><template #prefix
					><i class="ph-magic-wand ph-bold ph-lg"></i></template
				><template #label>{{
					i18n.ts._pages.blocks._radioButton.name
				}}</template
				><template #caption>{{
					i18n.ts._pages.variableNameHint
				}}</template></MkInput
			>
			<MkInput class="_formBlock" v-model="value.title"
				><template #label>{{
					i18n.ts._pages.blocks._radioButton.title
				}}</template></MkInput
			>
			<MkTextarea class="_formBlock" v-model="values"
				><template #label>{{
					i18n.ts._pages.blocks._radioButton.values
				}}</template></MkTextarea
			>
			<MkInput class="_formBlock" v-model="value.default"
				><template #label>{{
					i18n.ts._pages.blocks._radioButton.default
				}}</template></MkInput
			>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 選択肢ブロックの編集欄。選択肢は 1 行に 1 つずつ書く。
 *
 * @internal
 */
import { watch } from "vue";
import XContainer from "../page-editor.container.vue";
import MkTextarea from "@/components/form/textarea.vue";
import MkInput from "@/components/form/input.vue";
import { i18n } from "@/i18n";

const props = withDefaults(
	defineProps<{
		value: any;
	}>(),
	{
		value: {
			name: "",
			title: "",
			values: [],
		},
	}
);

let values: string = $ref((props.value.values ?? []).join("\n"));

watch($$(values), () => {
	props.value.values = values.split("\n");
});
</script>
