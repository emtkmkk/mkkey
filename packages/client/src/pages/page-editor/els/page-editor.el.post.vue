<template>
	<XContainer type="post" :draggable="true" @remove="() => $emit('remove')">
		<section class="_formRoot page-editor-form">
			<MkTextarea
				class="_formBlock"
				v-model="value.text"
				misskey-auto-complete
				><template #label>{{
					i18n.ts._pages.blocks._post.text
				}}</template></MkTextarea
			>
			<MkSwitch class="_formBlock" v-model="value.localOnly"
				><span>{{
					i18n.ts._pages.blocks._post.localOnly
				}}</span></MkSwitch
			>
			<MkSwitch class="_formBlock" v-model="value.attachCanvasImage"
				><span>{{
					i18n.ts._pages.blocks._post.attachCanvasImage
				}}</span></MkSwitch
			>
			<MkInput
				class="_formBlock"
				v-if="value.attachCanvasImage"
				v-model="value.canvasId"
				><template #label>{{
					i18n.ts._pages.blocks._post.canvasId
				}}</template></MkInput
			>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
import {} from "vue";
import XContainer from "../page-editor.container.vue";
import MkTextarea from "@/components/form/textarea.vue";
import MkInput from "@/components/form/input.vue";
import MkSwitch from "@/components/form/switch.vue";
import { i18n } from "@/i18n";

withDefaults(
	defineProps<{
		value: any;
	}>(),
	{
		value: {
			text: "",
			attachCanvasImage: false,
			localOnly: false,
			canvasId: "",
		},
	}
);
</script>
