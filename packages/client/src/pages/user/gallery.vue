<template>
	<MkSpacer :content-max="800">
		<MkPagination v-slot="{ items }" :pagination="pagination">
			<MkGalleryPostGrid :posts="items" />
		</MkPagination>
	</MkSpacer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * ユーザーページの「ギャラリー」タブ。
 *
 * @internal
 */
import { computed } from "vue";
import * as misskey from "calckey-js";
import MkGalleryPostGrid from "@/components/MkGalleryPostGrid.vue";
import MkPagination from "@/components/MkPagination.vue";

const props = defineProps<{
	user: misskey.entities.User;
}>();

const pagination = {
	endpoint: "users/gallery/posts" as const,
	limit: 12,
	params: computed(() => ({
		userId: props.user.id,
	})),
};
</script>
