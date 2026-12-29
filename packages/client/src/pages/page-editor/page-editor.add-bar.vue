<template>
	<div class="page-editor-add-bar">
		<button
			v-for="type in types"
			:key="type"
			class="_button"
			type="button"
			@click="emit('add', type)"
		>
			<i :class="getBlockIcon(type)"></i>
			<span>{{ getBlockLabel(type) }}</span>
		</button>
		<button class="_button" type="button" @click="openOthers">
			<i class="ph-dots-three ph-bold ph-lg"></i>
			<span>{{ i18n.ts.other }}</span>
		</button>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ブロック一覧の末尾に置く、ブロックの追加ボタン。
 *
 * @remarks
 * よく使う種類は 1 回押すだけで追加でき、それ以外は「その他」から選ぶ。
 * 動的なページでは、ボタンや入力欄も直接並べる。
 *
 * @internal
 */
import { computed, inject, ref } from "vue";
import {
	articleBlockTypes,
	chooseBlockType,
	dynamicBlockTypes,
	getBlockIcon,
	getBlockLabel,
	showAdvancedKey,
} from "./page-editor.block-types";
import type { BlockType } from "./page-editor.block-types";
import { i18n } from "@/i18n";

const emit = defineEmits<{
	(ev: "add", type: BlockType): void;
}>();

const showAdvanced = inject(showAdvancedKey, ref(false));

const types = computed(() =>
	showAdvanced.value
		? [...articleBlockTypes, ...dynamicBlockTypes]
		: articleBlockTypes
);

async function openOthers(ev: MouseEvent) {
	const type = await chooseBlockType(ev.currentTarget as HTMLElement, false);
	if (type) emit("add", type);
}
</script>

<style lang="scss" scoped>
.page-editor-add-bar {
	// 数が増えて折り返しても、ボタンの幅と位置が揃うようにする
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
	gap: 0.25rem;
	padding: 0.5rem;
	border: dashed 0.125rem var(--divider);
	border-radius: 0.5rem;

	> button {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 0.625rem 0.25rem;
		border-radius: 0.375rem;
		font-size: 0.8em;

		&:hover,
		&:focus-visible {
			color: var(--accent);
			background: var(--accentedBg);
		}
	}
}
</style>
