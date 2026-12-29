<template>
	<XContainer
		type="textareaInput"
		:draggable="true"
		@remove="() => $emit('remove')"
	>
		<section class="_formRoot page-editor-form">
			<MkInput class="_formBlock" v-model="value.name"
				><template #prefix
					><i class="ph-magic-wand ph-bold ph-lg"></i></template
				><template #label>{{
					i18n.ts._pages.blocks._textareaInput.name
				}}</template
				><template #caption>{{
					i18n.ts._pages.variableNameHint
				}}</template></MkInput
			>
			<MkInput class="_formBlock" v-model="value.text"
				><template #label>{{
					i18n.ts._pages.blocks._textareaInput.text
				}}</template></MkInput
			>
			<MkTextarea class="_formBlock" v-model="value.default"
				><template #label>{{
					i18n.ts._pages.blocks._textareaInput.default
				}}</template></MkTextarea
			>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
import {} from "vue";
import XContainer from "../page-editor.container.vue";
import MkTextarea from "@/components/form/textarea.vue";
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
