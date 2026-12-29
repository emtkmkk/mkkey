import * as misskey from "calckey-js";
import {
	ComputedRef,
	inject,
	isRef,
	onActivated,
	onDeactivated,
	onMounted,
	provide,
	ref,
	Ref,
	watch,
} from "vue";

export const setPageMetadata = Symbol("setPageMetadata");
export const pageMetadataProvider = Symbol("pageMetadataProvider");

export type PageMetadata = {
	title: string;
	subtitle?: string;
	icon?: string | null;
	avatar?: misskey.entities.User | null;
	userName?: misskey.entities.User | null;
	bg?: string;
};

export function definePageMetadata(
	metadata:
		| PageMetadata
		| null
		| Ref<PageMetadata | null>
		| ComputedRef<PageMetadata | null>,
): void {
	const _metadata = isRef(metadata) ? metadata : ref(metadata);

	provide(pageMetadataProvider, _metadata);

	const set = inject(setPageMetadata) as any;
	if (set) {
		set(_metadata);

		onMounted(() => {
			set(_metadata);
		});

		// 画面は使い回されるため、裏に回った画面がタイトルを上書きしないようにする
		let active = true;

		onActivated(() => {
			active = true;
			set(_metadata);
		});

		onDeactivated(() => {
			active = false;
		});

		// 投稿などを読み込んでからタイトルが決まる画面でも、ブラウザのタブ名に反映する
		watch(_metadata, () => {
			if (active) set(_metadata);
		});
	}
}

export function provideMetadataReceiver(
	callback: (info: ComputedRef<PageMetadata>) => void,
): void {
	provide(setPageMetadata, callback);
}

export function injectPageMetadata(): PageMetadata | undefined {
	return inject(pageMetadataProvider);
}
