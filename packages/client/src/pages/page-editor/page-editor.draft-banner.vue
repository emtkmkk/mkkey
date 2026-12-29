<template>
	<div class="page-editor-draft-banner _panel">
		<div class="text">
			<b>{{ i18n.ts._pages._draft.found }}</b>
			<span class="detail">
				{{ title || i18n.ts._pages.titlePlaceholder }}
				<MkTime :time="draft.savedAt" mode="detail" />
			</span>
			<span v-if="conflicted" class="conflict">{{
				i18n.ts._pages._draft.conflict
			}}</span>
		</div>
		<div class="buttons">
			<MkButton inline primary @click="emit('restore')">{{
				i18n.ts._pages._draft.restore
			}}</MkButton>
			<MkButton inline @click="emit('discard')">{{
				i18n.ts._pages._draft.discard
			}}</MkButton>
		</div>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 前回の書きかけが残っていることを知らせ、復元か破棄を選んでもらう案内。
 *
 * @remarks
 * ダイアログにすると閉じただけで消してしまうおそれがあるため、画面内に出したままにする。
 *
 * @internal
 */
import type { PageDraft } from "./page-editor.drafts";
import MkButton from "@/components/MkButton.vue";
import { i18n } from "@/i18n";

const props = defineProps<{
	draft: PageDraft;
	/** 今のページの更新日時。新規作成なら省略する。 */
	pageUpdatedAt?: string | null;
}>();

const emit = defineEmits<{
	(ev: "restore"): void;
	(ev: "discard"): void;
}>();

const title = $computed(() => JSON.parse(props.draft.json).title as string);

/** 書きかけの後に、別の端末などでページが更新されたか */
const conflicted = $computed(
	() =>
		props.pageUpdatedAt != null &&
		props.draft.basePageUpdatedAt !== props.pageUpdatedAt,
);
</script>

<style lang="scss" scoped>
.page-editor-draft-banner {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.75rem;
	margin-bottom: 1rem;
	padding: 1rem;
	border: solid 0.0625rem var(--accent);
	border-radius: 0.5rem;

	> .text {
		display: flex;
		flex: 1 1 15rem;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
		overflow-wrap: anywhere;

		> .detail {
			font-size: 0.85em;
			opacity: 0.75;
		}

		> .conflict {
			font-size: 0.85em;
			color: var(--error);
		}
	}

	> .buttons {
		display: flex;
		gap: 0.5rem;
	}
}
</style>
