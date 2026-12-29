<template>
	<XContainer
		type="numberInput"
		:draggable="true"
		@remove="() => $emit('remove')"
	>
		<section class="_formRoot page-editor-form">
			<MkInput class="_formBlock" v-model="value.name">
				<template #prefix
					><i class="ph-magic-wand ph-bold ph-lg"></i
				></template>
				<template #label>{{
					i18n.ts._pages.blocks._numberInput.name
				}}</template
				><template #caption>{{
					i18n.ts._pages.variableNameHint
				}}</template>
			</MkInput>
			<MkInput class="_formBlock" v-model="value.text">
				<template #label>{{
					i18n.ts._pages.blocks._numberInput.text
				}}</template>
			</MkInput>
			<MkInput class="_formBlock" v-model="value.default" type="number">
				<template #label>{{
					i18n.ts._pages.blocks._numberInput.default
				}}</template>
			</MkInput>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
import {} from "vue";
import XContainer from "../page-editor.container.vue";
import MkInput from "@/components/form/input.vue";
import { i18n } from "@/i18n";

withDefaults(
	defineProps<{
		value: any;
	}>(),
	{
		value: {
			name: "",
		},
	}
);
</script>
