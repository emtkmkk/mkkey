<template>
	<XContainer type="note" :draggable="true" @remove="() => $emit('remove')">
		<section class="_formRoot page-editor-form">
			<MkInput class="_formBlock" v-model="id" debounce>
				<template #label>{{ i18n.ts._pages.blocks._note.id }}</template>
				<template #caption>{{
					notFound
						? i18n.ts._pages.noteNotFound
						: i18n.ts._pages.blocks._note.idDescription
				}}</template>
			</MkInput>
			<MkSwitch class="_formBlock" v-model="value.detailed"
				><span>{{
					i18n.ts._pages.blocks._note.detailed
				}}</span></MkSwitch
			>

			<XNote
				v-if="note && !value.detailed"
				:key="note.id + ':normal'"
				v-model:note="note"
				style="margin-bottom: 1rem"
			/>
			<XNoteDetailed
				v-if="note && value.detailed"
				:key="note.id + ':detail'"
				v-model:note="note"
				style="margin-bottom: 1rem"
			/>
		</section>
	</XContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 投稿の埋め込みブロックの編集欄。投稿の ID か URL を受け取る。
 *
 * @internal
 */
import { watch } from "vue";
import XContainer from "../page-editor.container.vue";
import MkInput from "@/components/form/input.vue";
import MkSwitch from "@/components/form/switch.vue";
import XNote from "@/components/MkNote.vue";
import XNoteDetailed from "@/components/MkNoteDetailed.vue";
import { url as localUrl } from "@/config";
import * as os from "@/os";
import { i18n } from "@/i18n";

const props = defineProps<{
	value: any;
}>();

let id = $ref<string | null>(props.value.note);
let note = $ref<any>(null);
let notFound = $ref(false);

/**
 * 入力された ID か URL から投稿を取得する
 *
 * @remarks
 * 他のサーバーの URL は末尾が別の ID なので、このサーバーでの投稿に変換してもらう。
 */
async function fetchNote(input: string): Promise<any> {
	if (!/^https?:\/\//.test(input)) {
		return await os.api("notes/show", { noteId: input });
	}
	const url = new URL(input);
	const localId = /^\/notes\/([^/]+)/.exec(url.pathname)?.[1];
	if (url.origin === localUrl && localId) {
		return await os.api("notes/show", { noteId: localId });
	}
	const result = await os.api("ap/show", { uri: input });
	if (result.type !== "Note") throw new Error("Not a note");
	return result.object;
}

watch(
	$$(id),
	async (newId, oldId) => {
		const input = newId?.trim() ?? "";
		notFound = false;
		if (input === "") {
			note = null;
			if (oldId) props.value.note = null;
			return;
		}

		try {
			const fetched = await fetchNote(input);
			// 取得中に入力が変わっていたら、新しい入力の結果を待つ
			if (id !== newId) return;
			note = fetched;
			if (props.value.note !== fetched.id) props.value.note = fetched.id;
		} catch {
			if (id !== newId) return;
			note = null;
			notFound = true;
		}
	},
	{ immediate: true }
);
</script>
