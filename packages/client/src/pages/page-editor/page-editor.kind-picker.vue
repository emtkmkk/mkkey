<template>
	<div class="page-editor-kind-picker">
		<h2>{{ i18n.ts._pages._kinds.title }}</h2>
		<button
			v-for="kind in kinds"
			:key="kind.value"
			class="_button _panel"
			type="button"
			@click="emit('choose', kind.value)"
		>
			<i :class="`${kind.icon} ph-bold ph-lg`"></i>
			<span class="text">
				<span class="name">{{ kind.name }}</span>
				<span class="description">{{ kind.description }}</span>
			</span>
		</button>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ページの新規作成時に、作りたいページの種類を選ぶ画面。
 *
 * @remarks
 * 記事と動的なページは同じくらい作られるため、どちらかを既定にせず並べて見せる。
 * NOTE: 種類はサーバーに保存しない。編集画面を開いたときの初期状態を決めるだけで、後から変えられる。
 *
 * @internal
 */
import type { PageKind } from "./page-editor.block-types";
import { i18n } from "@/i18n";

const emit = defineEmits<{
	(ev: "choose", kind: PageKind): void;
}>();

const kinds: {
	value: PageKind;
	icon: string;
	name: string;
	description: string;
}[] = [
	{
		value: "article",
		icon: "ph-article",
		name: i18n.ts._pages._kinds.article,
		description: i18n.ts._pages._kinds.articleDescription,
	},
	{
		value: "dynamic",
		icon: "ph-magic-wand",
		name: i18n.ts._pages._kinds.dynamic,
		description: i18n.ts._pages._kinds.dynamicDescription,
	},
	{
		value: "play",
		icon: "ph-code",
		name: i18n.ts._pages.playMode.enable,
		description: i18n.ts._pages._kinds.playDescription,
	},
];
</script>

<style lang="scss" scoped>
.page-editor-kind-picker {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;

	> h2 {
		margin: 0.5rem 0;
		font-size: 1.2em;
	}

	> button {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1.25rem;
		border: solid 0.0625rem var(--divider);
		border-radius: 0.5rem;
		text-align: left;

		&:hover,
		&:focus-visible {
			border-color: var(--accent);
		}

		> i {
			flex-shrink: 0;
			font-size: 1.75em;
			color: var(--accent);
		}

		> .text {
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
			white-space: normal;

			> .name {
				font-weight: bold;
			}

			> .description {
				font-size: 0.85em;
				opacity: 0.75;
			}
		}
	}
}
</style>
