<template>
	<div class="_formRoot">
		<template v-if="stats">
			<MkKeyValue
				oneline
				style="margin: 1em 0"
				:post="true"
				@postAction="post"
			>
				<template #key>{{ i18n.ts.power }}</template>
				<template #value>{{ number(stats.power) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.powerRank }}</template>
				<template #value>{{
					`${stats.powerRank ?? "N/A"} ( ${stats.nextRank ?? "N/A"} )`
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline v-if="stats.starPower" style="margin: 1em 0">
				<template #key>{{ "⭐" }}</template>
				<template #value>{{
					number(stats.starPower ?? "N/A")
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.notesCount }}</template>
				<template #value>{{ number(stats.notesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.notesPostDays }}</template>
				<template #value>{{ number(stats.notesPostDays) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.averagePostCount }}</template>
				<template #value>{{ number(stats.averagePostCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.averageWordCount }}</template>
				<template #value>{{ number(stats.averageWordCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.repliesCount }}</template>
				<template #value>{{ number(stats.repliesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.renotesCount }}</template>
				<template #value>{{ number(stats.renotesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.quotesCount }}</template>
				<template #value>{{ number(stats.quotesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.repliedCount }}</template>
				<template #value>{{ number(stats.repliedCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.renotedCount }}</template>
				<template #value>{{ number(stats.renotedCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.sentReactionsCount }}</template>
				<template #value>{{
					number(stats.sentReactionsCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.receivedReactionsCount }}</template>
				<template #value>{{
					number(stats.receivedReactionsCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{
					i18n.ts.averageSentReactionsCount
				}}</template>
				<template #value>{{
					number(stats.averageSentReactionsCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{
					i18n.ts.averageReceivedReactionsCount
				}}</template>
				<template #value>{{
					number(stats.averageReceivedReactionsCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.pollVotesCount }}</template>
				<template #value>{{ number(stats.pollVotesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.pollVotedCount }}</template>
				<template #value>{{ number(stats.pollVotedCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.noteFavoritesCount }}</template>
				<template #value>{{
					number(stats.noteFavoritesCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.followingCount }}</template>
				<template #value>{{ number(stats.followingCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key
					>{{ i18n.ts.followingCount }} ({{
						i18n.ts.local
					}})</template
				>
				<template #value>{{
					number(stats.localFollowingCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key
					>{{ i18n.ts.followingCount }} ({{
						i18n.ts.remote
					}})</template
				>
				<template #value>{{
					number(stats.remoteFollowingCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.followersCount }}</template>
				<template #value>{{ number(stats.followersCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key
					>{{ i18n.ts.followersCount }} ({{
						i18n.ts.local
					}})</template
				>
				<template #value>{{
					number(stats.localFollowersCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key
					>{{ i18n.ts.followersCount }} ({{
						i18n.ts.remote
					}})</template
				>
				<template #value>{{
					number(stats.remoteFollowersCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.deliverServersCount }}</template>
				<template #value>{{
					number(stats.deliverServersCount)
				}}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.pageLikesCount }}</template>
				<template #value>{{ number(stats.pageLikesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.pageLikedCount }}</template>
				<template #value>{{ number(stats.pageLikedCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.driveFilesCount }}</template>
				<template #value>{{ number(stats.driveFilesCount) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.driveUsage }}</template>
				<template #value>{{ bytes(stats.driveUsage, 2) }}</template>
			</MkKeyValue>
			<MkKeyValue oneline style="margin: 1em 0">
				<template #key>{{ i18n.ts.ojPower }}</template>
				<template #value>{{ number(stats.ojPower) }}</template>
			</MkKeyValue>
			<MkKeyValue
				oneline
				v-if="stats.totalInviteCount"
				style="margin: 1em 0"
			>
				<template #key>{{ i18n.ts.totalInviteCount }}</template>
				<template #value>{{ number(stats.totalInviteCount) }}</template>
			</MkKeyValue>
		</template>
		<MkLoading v-else />
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 設定の「その他」から開く、自分のアカウントの統計ページ
 *
 * @remarks
 * - users/stats で自分の統計（パワー・投稿数・フォロー数など）を取得して並べる。
 * - 以前は「その他」（account-info.vue）に直接並んでいたが、項目が多く画面が長くなるのと、
 *   その他を開くたびに統計を取得していたので、専用ページに分けた。
 * - パワーの行と右上のボタンから、パワーを投稿フォームに流し込める。
 *
 * @internal
 */
import { onMounted, ref } from "vue";
import MkKeyValue from "@/components/MkKeyValue.vue";
import * as os from "@/os";
import number from "@/filters/number";
import bytes from "@/filters/bytes";
import { $i } from "@/account";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";
import { defaultStore } from "@/store";

/**
 * users/stats の応答
 *
 * @remarks
 * 取得が終わるまでは null（読み込み中の表示に使う）。
 * NOTE: 応答の型が calckey-js 側に無い項目（power など）を含むため any にしている。
 */
const stats = ref<any>(null);

/**
 * パワー投稿ボタンを押した回数
 *
 * @remarks
 * 押すたびに投稿文の書き方を交互に切り替えるために使う。
 */
let powerShowCount = 0;

onMounted(() => {
	os.api("users/stats", {
		userId: $i!.id,
	}).then((response) => {
		stats.value = response;
	});
});

const headerActions = $computed(() => [
	{
		icon: "ph-note-pencil ph-bold ph-lg",
		text: i18n.ts.postForm,
		iconOnly: true,
		handler: post,
	},
]);

const headerTabs = $computed(() => []);

/**
 * 自分のパワーとランクを書いた投稿フォームを開く
 *
 * @remarks
 * 統計を取得できていない（パワーやランクが無い）ときは何もしない。
 * 2 回に 1 回（woozyMode が有効なら毎回）、くだけた書き方の文面にする。
 */
function post() {
	if (stats.value && stats.value.power && stats.value.powerRank) {
		powerShowCount += 1;
		if (powerShowCount % 2 === 0 || defaultStore.state.woozyMode) {
			os.post({
				initialText: `(´へεへ\`*)＜${
					stats.value.power > 100000000
						? `${Math.floor(stats.value.power / 10000000) / 10}億`
						: stats.value.power > 100000
						? `${Math.floor(stats.value.power / 10000)}万`
						: stats.value.power > 1000
						? `${Math.floor(stats.value.power / 1000) / 10}万`
						: stats.value.power
				}パワーなう\n\n(´へεへ\`*)＜${stats.value.powerRank.replace(
					"⭐",
					"$[rainbow.speed=2s ⭐]"
				)}ランクなう\n\n☝( ◠‿◠ )☝「次のランクまでたったの${(
					(1000 - (stats.value.rankPoint % 1000)) /
					10
				).toFixed(1)}%か…ザコめ…」\n\n#もこきーパワー`,
				initialLocalOnly: true,
				instant: true,
			});
		} else {
			os.post({
				initialText: `<center>私のパワーは\n$[x2 $[tada ${number(
					stats.value.power
				)}]]\nです。\n\nランクは\n$[x2 $[tada ${stats.value.powerRank.replace(
					"⭐",
					"$[rainbow.speed=2s ⭐]"
				)}]] ( ${
					stats.value.nextRank ?? "?%"
				} )\nです。\n\n#もこきーパワー</center>`,
				initialLocalOnly: true,
				instant: true,
			});
		}
	}
}

definePageMetadata({
	title: i18n.ts.statistics,
	icon: "ph-chart-bar ph-bold ph-lg",
});
</script>
