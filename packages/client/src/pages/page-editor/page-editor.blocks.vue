<template>
	<div class="page-editor-blocks">
		<XDraggable
			v-model="blocks"
			tag="div"
			class="list"
			item-key="id"
			handle=".drag-handle"
			:group="{ name: 'blocks' }"
			:disabled="readonly"
			animation="150"
			swap-threshold="0.5"
		>
			<template #item="{ element, index }">
				<div class="item" :data-block-id="element.id">
					<button
						v-if="!readonly"
						v-tooltip="i18n.ts._pages.insertBlockHere"
						class="insert _button"
						type="button"
						:aria-label="i18n.ts._pages.insertBlockHere"
						@click="(ev) => openInsertMenu(ev, index)"
					>
						<i class="ph-plus ph-bold"></i>
					</button>
					<component
						:is="'x-' + element.type"
						:value="element"
						:hpml="hpml"
						@update:value="updateItem"
						@remove="() => removeItem(element)"
						@insert-after="(added) => insertAfter(element, added)"
					/>
				</div>
			</template>
		</XDraggable>
		<XAddBar
			v-if="!readonly"
			class="add-bar"
			@add="(type) => addBlock(type, blocks.length)"
		/>
	</div>
</template>

<script lang="ts">
/**
 * @packageDocumentation
 *
 * ページ編集画面のブロック一覧。並べ替え・追加・削除を受け持つ。
 *
 * @remarks
 * セクションや IF の中でも同じものを入れ子で使う。
 *
 * @internal
 */
import { defineComponent, defineAsyncComponent, nextTick } from "vue";
import type { PropType } from "vue";
import XAddBar from "./page-editor.add-bar.vue";
import {
	chooseBlockType,
	createBlock,
	getInitialName,
} from "./page-editor.block-types";
import type { BlockType, EditorBlock } from "./page-editor.block-types";
import XSection from "./els/page-editor.el.section.vue";
import XText from "./els/page-editor.el.text.vue";
import XTextarea from "./els/page-editor.el.textarea.vue";
import XImage from "./els/page-editor.el.image.vue";
import XButton from "./els/page-editor.el.button.vue";
import XTextInput from "./els/page-editor.el.text-input.vue";
import XTextareaInput from "./els/page-editor.el.textarea-input.vue";
import XNumberInput from "./els/page-editor.el.number-input.vue";
import XSwitch from "./els/page-editor.el.switch.vue";
import XIf from "./els/page-editor.el.if.vue";
import XPost from "./els/page-editor.el.post.vue";
import XCounter from "./els/page-editor.el.counter.vue";
import XRadioButton from "./els/page-editor.el.radio-button.vue";
import XCanvas from "./els/page-editor.el.canvas.vue";
import XNote from "./els/page-editor.el.note.vue";
import { i18n } from "@/i18n";

export default defineComponent({
	components: {
		XDraggable: defineAsyncComponent(() =>
			import("vuedraggable").then((x) => x.default)
		),
		XAddBar,
		XSection,
		XText,
		XImage,
		XButton,
		XTextarea,
		XTextInput,
		XTextareaInput,
		XNumberInput,
		XSwitch,
		XIf,
		XPost,
		XCounter,
		XRadioButton,
		XCanvas,
		XNote,
	},

	props: {
		modelValue: {
			type: Array as PropType<EditorBlock[]>,
			required: true,
		},
		hpml: {
			required: true,
		},
		readonly: {
			type: Boolean,
			default: false,
		},
	},

	emits: ["update:modelValue"],

	data() {
		return { i18n };
	},

	computed: {
		blocks: {
			get(): EditorBlock[] {
				return this.modelValue;
			},
			set(value: EditorBlock[]) {
				this.$emit("update:modelValue", value);
			},
		},
	},

	methods: {
		updateItem(v: EditorBlock) {
			const i = this.blocks.findIndex((x) => x.id === v.id);
			const newValue = [
				...this.blocks.slice(0, i),
				v,
				...this.blocks.slice(i + 1),
			];
			this.$emit("update:modelValue", newValue);
		},

		removeItem(el: EditorBlock) {
			const i = this.blocks.findIndex((x) => x.id === el.id);
			const newValue = [
				...this.blocks.slice(0, i),
				...this.blocks.slice(i + 1),
			];
			this.$emit("update:modelValue", newValue);
		},

		insertAt(index: number, added: EditorBlock[]) {
			this.$emit("update:modelValue", [
				...this.blocks.slice(0, index),
				...added,
				...this.blocks.slice(index),
			]);
		},

		/** 指定したブロックの直後に追加する（画像の貼り付けなど、ブロック側からの依頼用） */
		insertAfter(el: EditorBlock, added: EditorBlock[]) {
			const i = this.blocks.findIndex((x) => x.id === el.id);
			this.insertAt(i + 1, added);
		},

		async addBlock(type: BlockType, index: number) {
			const block = createBlock(
				type,
				getInitialName(type, (name) => this.hpml.isUsedName(name))
			);
			this.insertAt(index, [block]);

			// 追加してすぐ書き始められるよう、最初の入力欄にカーソルを移す
			await nextTick();
			this.$el
				.querySelector(`[data-block-id="${block.id}"]`)
				?.querySelector("textarea, input:not([type=file])")
				?.focus();
		},

		async openInsertMenu(ev: MouseEvent, index: number) {
			const type = await chooseBlockType(
				ev.currentTarget as HTMLElement,
				true
			);
			if (type) this.addBlock(type, index);
		},
	},
});
</script>

<style lang="scss" scoped>
.page-editor-blocks {
	> .list {
		// ブロックが無くても、他の場所からドラッグして入れられる高さを残す
		min-height: 1rem;

		> .item {
			> .insert {
				display: flex;
				align-items: center;
				gap: 0.5rem;
				width: 100%;
				height: 1.75rem;
				color: var(--fg);
				opacity: 0.4;

				// 「＋」の左右に線を引き、ブロックの間に入ることを示す
				&::before,
				&::after {
					content: "";
					flex: 1;
					height: 0.0625rem;
					background: var(--divider);
				}

				&:hover,
				&:focus-visible {
					color: var(--accent);
					opacity: 1;

					&::before,
					&::after {
						background: var(--accent);
					}
				}
			}

			// 閲覧専用のときは「＋」が無いので、代わりに余白を空ける
			& + .item > :first-child:not(.insert) {
				margin-top: 1rem;
			}
		}
	}

	> .add-bar {
		margin-top: 1rem;
	}
}
</style>
