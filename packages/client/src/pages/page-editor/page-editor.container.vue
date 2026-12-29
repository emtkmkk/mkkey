<template>
	<div class="cpjygsrt" :class="{ error: error != null, warn: warn != null }">
		<header>
			<div class="title">
				<slot name="header"
					><template v-if="type"
						><i :class="getBlockIcon(type)"></i>
						{{ getBlockLabel(type) }}</template
					></slot
				>
			</div>
			<div class="buttons">
				<slot v-if="!isReadonly" name="func"></slot>
				<button
					v-if="removable && !isReadonly"
					class="_button"
					@click="remove()"
				>
					<i class="ph-trash ph-bold ph-lg"></i>
				</button>
				<div
					v-if="draggable && !isReadonly"
					class="drag-handle _button"
				>
					<i class="ph-dots-six-vertical ph-bold ph-lg"></i>
				</div>
				<button class="_button" @click="toggleContent(!showBody)">
					<template v-if="showBody"
						><i class="ph-caret-up ph-bold ph-lg"></i
					></template>
					<template v-else
						><i class="ph-caret-down ph-bold ph-lg"></i
					></template>
				</button>
			</div>
		</header>
		<p v-show="showBody" v-if="error != null" class="error">
			{{
				i18n.t("_pages.script.typeError", {
					slot: error.arg + 1,
					expect: i18n.t(`script.types.${error.expect}`),
					actual: i18n.t(`script.types.${error.actual}`),
				})
			}}
		</p>
		<p v-show="showBody" v-if="warn != null" class="warn">
			{{
				i18n.t("_pages.script.thereIsEmptySlot", {
					slot: warn.slot + 1,
				})
			}}
		</p>
		<div v-show="showBody" class="body" :class="{ readonly: isReadonly }">
			<slot></slot>
		</div>
	</div>
</template>

<script lang="ts">
/**
 * @packageDocumentation
 *
 * ページ編集画面のブロックの枠。見出し・削除・並べ替え・折りたたみのボタンを持つ。
 *
 * @internal
 */
import { defineComponent, inject } from "vue";
import type { PropType } from "vue";
import { getBlockIcon, getBlockLabel } from "./page-editor.block-types";
import type { BlockType } from "./page-editor.block-types";
import { i18n } from "@/i18n";

export default defineComponent({
	setup() {
		// ソース閲覧時は子要素の編集を抑止する
		const isReadonly = inject("readonly", false);
		return { isReadonly };
	},
	props: {
		/** ブロックの種類。見出しの名前とアイコンに使う。変数の編集欄では指定しない。 */
		type: {
			type: String as PropType<BlockType>,
			required: false,
		},
		expanded: {
			type: Boolean,
			default: true,
		},
		removable: {
			type: Boolean,
			default: true,
		},
		draggable: {
			type: Boolean,
			default: false,
		},
		error: {
			required: false,
			default: null,
		},
		warn: {
			required: false,
			default: null,
		},
	},
	emits: ["toggle", "remove"],
	data() {
		return {
			showBody: this.expanded,
			getBlockIcon,
			getBlockLabel,
			i18n,
		};
	},
	methods: {
		toggleContent(show: boolean) {
			this.showBody = show;
			this.$emit("toggle", show);
		},
		remove() {
			this.$emit("remove");
		},
	},
});
</script>

<style lang="scss" scoped>
.cpjygsrt {
	position: relative;
	overflow: hidden;
	background: var(--panel);
	border: solid 0.0625rem var(--divider);
	border-radius: 0.5rem;

	// 入力中のブロックが分かるように枠の色を変える
	&:focus-within {
		border-color: var(--accent);
	}

	&.warn {
		border: solid 0.125rem #f6c177;
	}

	&.error {
		border: solid 0.125rem #eb6f92;
	}

	& + .cpjygsrt {
		margin-top: 1rem;
	}

	> header {
		> .title {
			z-index: 1;
			margin: 0;
			padding: 0 1rem;
			line-height: 2.625rem;
			font-size: 0.8em;
			opacity: 0.7;

			> i {
				margin-right: 0.375rem;
			}

			&:empty {
				display: none;
			}
		}

		> .buttons {
			position: absolute;
			z-index: 2;
			top: 0;
			right: 0;

			> ._button {
				padding: 0;
				width: 2.625rem;
				font-size: 0.9em;
				line-height: 2.625rem;
			}

			.drag-handle {
				display: inline-block;
				text-align: center;
				cursor: move;
			}
		}
	}

	> .warn {
		color: #ea9d34;
		margin: 0;
		padding: 1rem 1rem 0 1rem;
		font-size: 0.875rem;
	}

	> .error {
		color: #b4637a;
		margin: 0;
		padding: 1rem 1rem 0 1rem;
		font-size: 0.875rem;
	}

	> .body {
		&.readonly {
			pointer-events: none;
			user-select: text;
		}

		::v-deep(.page-editor-form) {
			padding: 0.25rem 1rem 1.25rem 1rem;
		}

		::v-deep(.juejbjww),
		::v-deep(.eiipwacr) {
			&:not(.inline):first-child {
				margin-top: 1.75rem;
			}

			&:not(.inline):last-child {
				margin-bottom: 1.25rem;
			}
		}
	}
}
</style>
