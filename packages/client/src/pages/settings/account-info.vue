<template>
	<div class="_formRoot">
		<MkKeyValue>
			<template #key>ID</template>
			<template #value
				><span class="_monospace">{{ $i.id }}</span></template
			>
		</MkKeyValue>

		<FormSection>
			<MkKeyValue>
				<template #key>{{ i18n.ts.registeredDate }}</template>
				<template #value
					><MkTime :time="$i.createdAt" mode="detail"
				/></template>
			</MkKeyValue>
		</FormSection>


		<FormSection>
			<template #label>他サーバー絵文字</template>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>取得状態</template>
				<template #value>{{
					(instance.remoteEmojiMode === "all"
						? "全て"
						: instance.remoteEmojiMode === "plus"
						? "一部"
						: "無し") +
					(!instance.remoteEmojiMode || true
						? ""
						: " (キャッシュ無し)")
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>取得数</template>
				<template #value>{{
					number(instance.remoteEmojiCount ?? 0)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>サイズ</template>
				<template #value>{{
					bytes(JSON.stringify(instance)?.length, 2) ?? "N/A"
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>最終取得</template>
				<template v-if="instance.emojiFetchDate" #value>
					<MkTime :time="instance.emojiFetchDate" mode="relative" />
				</template>
				<template v-else #value>
					{{ "N/A" }}
				</template>
			</MkKeyValue>
			<FormButton @click="refetchEmoji"
				><i class="ph-arrows-counter-clockwise ph-bold ph-lg"></i>
				{{ i18n.ts.refetch }}</FormButton
			>
		</FormSection>

		<FormSection>
			<template #label>{{ i18n.ts.other }}</template>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>複数リアクション</template>
				<template #value>{{
					$i.patron ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>メール認証</template>
				<template #value>{{
					$i.emailVerified ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>二段階認証</template>
				<template #value>{{
					$i.twoFactorEnabled ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>物理キー</template>
				<template #value>{{
					$i.securityKeys ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>パスワードレス</template>
				<template #value>{{
					$i.usePasswordLessLogin ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>モデレーター</template>
				<template #value>{{
					$i.isModerator ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>管理者</template>
				<template #value>{{
					$i.isAdmin ? i18n.ts.yes : i18n.ts.no
				}}</template>
			</MkKeyValue>
		</FormSection>

		<FormLink to="/settings/account-stats" class="_formBlock"
			><template #icon><i class="ph-chart-bar ph-bold ph-lg"></i></template
			>{{ i18n.ts.statistics }}</FormLink
		>

		<FormLink to="/registry" class="_formBlock"
			><template #icon><i class="ph-gear-six ph-bold ph-lg"></i></template
			>{{ i18n.ts.registry }}</FormLink
		>

		<FormLink to="/errorlog" class="_formBlock"
			><template #icon><i class="ph-wrench ph-bold ph-lg"></i></template
			>{{ "errorlog" }}</FormLink
		>

		<FormLink
			v-if="$store.state.developer"
			to="/bios"
			external
			class="_formBlock"
			><template #icon><i class="ph-wrench ph-bold ph-lg"></i></template
			>{{ i18n.ts.bios }}</FormLink
		>

		<FormLink to="/settings/delete-account" class="_formBlock"
			><template #icon><i class="ph-warning ph-bold ph-lg"></i></template
			>{{ "アカウント削除申請" }}</FormLink
		>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 設定の「その他」ページ（アカウント情報）
 *
 * @remarks
 * - ID・登録日・他サーバー絵文字の取得状態・アカウントの状態を表示する。
 * - 統計は users/stats の取得が重めなので、別ページ（account-stats.vue）に分け、
 *   ここにはリンクだけを置いている。開いたときだけ取得するようにするため。
 *
 * @internal
 */
import FormSection from "@/components/form/section.vue";
import FormLink from "@/components/form/link.vue";
import MkKeyValue from "@/components/MkKeyValue.vue";
import FormButton from "@/components/MkButton.vue";
import number from "@/filters/number";
import bytes from "@/filters/bytes";
import { $i } from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import { instance } from "@/instance";
import { unisonReload } from "@/scripts/unison-reload";
import { defaultStore } from "@/store";

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

function refetchEmoji() {
	defaultStore.set("remoteEmojisFetch", "once");
	unisonReload();
}

definePageMetadata({
	title: i18n.ts.accountInfo,
	icon: "ph-info ph-bold ph-lg",
});
</script>
