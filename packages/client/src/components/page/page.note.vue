<template>
	<div class="voxdxuby">
		<XNote
			v-if="note && !block.detailed"
			:key="note.id + ':normal'"
			:note="note"
		/>
		<XNoteDetailed
			v-if="note && block.detailed"
			:key="note.id + ':detail'"
			:note="note"
			:notAutoFocus="true"
		/>
	</div>
</template>

<script lang="ts">
import { defineComponent, onMounted, PropType, Ref, ref } from "vue";
import XNote from "@/components/MkNote.vue";
import XNoteDetailed from "@/components/MkNoteDetailed.vue";
import * as os from "@/os";
import { NoteBlock } from "@/scripts/hpml/block";

export default defineComponent({
	components: {
		XNote,
		XNoteDetailed,
	},
	props: {
		block: {
			type: Object as PropType<NoteBlock>,
			required: true,
		},
	},
	setup(props, ctx) {
		const note: Ref<Record<string, any> | null> = ref(null);

		onMounted(() => {
			if (!props.block.note) return;
			os.api("notes/show", { noteId: props.block.note })
				.then((result) => {
					note.value = result;
				})
				.catch((err) => {
					// 削除された投稿や見られない投稿は、何も表示しない
					console.warn("Failed to load embedded note", err);
				});
		});

		return {
			note,
		};
	},
});
</script>

<style lang="scss" scoped>
.voxdxuby {
	margin: 1em 0;
}
</style>
