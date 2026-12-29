<template>
	<XContainer :draggable="true" @remove="() => $emit('remove')">
		<template #header
			><i class="ph-text-h ph-bold ph-lg"></i>
			{{ i18n.ts._pages.blocks.section }}</template
		>

		<section class="ilrvjyvi">
			<input
				v-model="value.title"
				class="title"
				type="text"
				:placeholder="i18n.ts._pages.sectionTitlePlaceholder"
				:aria-label="i18n.ts._pages.sectionTitlePlaceholder"
				:readonly="unref(readonly)"
			/>
			<XBlocks
				v-model="value.children"
				class="children"
				:hpml="hpml"
				:readonly="unref(readonly)"
			/>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * セクション（見出しと、その下の内容）の編集欄。
 *
 * @internal
 */
import { defineAsyncComponent, inject, unref } from "vue";
import XContainer from "../page-editor.container.vue";
import { i18n } from "@/i18n";

const XBlocks = defineAsyncComponent(() => import("../page-editor.blocks.vue"));

/** ソース閲覧時は子ブロックの編集を抑止する */
const readonly = inject("readonly", false);

const props = defineProps<{
	value: any;
	hpml: any;
}>();

// 以前の編集画面で追加された直後のセクションなど、children を持たないデータに備える
props.value.children ??= [];
</script>

<style lang="scss" scoped>
.ilrvjyvi {
	> .title {
		display: block;
		box-sizing: border-box;
		width: 100%;
		padding: 0.25rem 1rem;
		border: none;
		outline: none;
		background: transparent;
		color: var(--fg);
		font: inherit;
		font-size: 1.35em;
		font-weight: bold;
	}

	> .children {
		padding: 0.5rem 1rem 1rem 1rem;

		@media (max-width: 31.25rem) {
			padding: 0.5rem 0.5rem 0.5rem 0.5rem;
		}
	}
}
</style>
