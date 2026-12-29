<template>
	<XContainer
		type="counter"
		:draggable="true"
		@remove="() => $emit('remove')"
	>
		<section class="_formRoot page-editor-form">
			<MkInput class="_formBlock" v-model="value.name">
				<template #prefix
					><i class="ph-magic-wand ph-bold ph-lg"></i
				></template>
				<template #label>{{
					i18n.ts._pages.blocks._counter.name
				}}</template
				><template #caption>{{
					i18n.ts._pages.variableNameHint
				}}</template>
			</MkInput>
			<MkInput class="_formBlock" v-model="value.text">
				<template #label>{{
					i18n.ts._pages.blocks._counter.text
				}}</template>
			</MkInput>
			<MkInput class="_formBlock" v-model="value.inc" type="number">
				<template #label>{{
					i18n.ts._pages.blocks._counter.inc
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
