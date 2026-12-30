<template>
	<MkStickyContainer>
		<template #header><MkPageHeader /></template>
		<MkSpacer :content-max="700">
			<div v-if="state === 'loading'" :class="$style.message">
				<MkLoading />
			</div>
			<MkError v-else-if="state === 'error'" @retry="load()" />
			<div
				v-else-if="!review && !processing && !canCreate"
				class="_fullinfo"
			>
				<div>{{ t.unavailable }}</div>
			</div>
			<div v-else-if="!review" :class="$style.message">
				<template v-if="processing">
					<MkLoading />
					<p>{{ t.processing }}</p>
				</template>
				<template v-else>
					<p>{{ t.intro }}</p>
					<div :class="$style.actions">
						<MkButton primary rounded @click="start">
							<i class="ph-confetti ph-bold ph-lg"></i> {{ t.start }}
						</MkButton>
					</div>
				</template>
			</div>
			<div v-else :class="$style.root">
				<XHero
					:year="review.year"
					:notes-count="review.notesCount"
					:share="share"
				/>

				<section v-if="review.notesCount > 0" :class="[$style.card, $style.numbers]">
					<div v-for="item in numbers" :key="item.label">
						<b>{{ item.value }}</b>
						<span>{{ item.label }}</span>
					</div>
				</section>

				<section v-if="review.firstNote" :class="$style.card">
					<h2>{{ i18n.t("_yearReview.firstNote", { note: i18n.ts.note }) }}</h2>
					<XNote :class="$style.note" :note="review.firstNote" />
				</section>

				<section v-if="review.topNote" :class="$style.card">
					<h2>{{ i18n.t("_yearReview.topNote", { note: i18n.ts.note }) }}</h2>
					<XNote :class="$style.note" :note="review.topNote" />
				</section>

				<section :class="$style.card">
					<MkSwitch v-model="includeBots">
						{{ t.includeBots }}
						<template #caption>{{ t.includeBotsCaption }}</template>
					</MkSwitch>
				</section>

				<section
					v-for="group in reactionGroups"
					:key="group.label"
					:class="$style.card"
				>
					<h2>
						{{ group.label }}
						<span :class="$style.count">{{ number(group.total) }}</span>
					</h2>
					<ol :class="$style.reactions">
						<li v-for="item in group.items" :key="item.reaction">
							<span :class="$style.reaction">
								<MkReactionIcon
									:reaction="item.reaction"
									:custom-emojis="review.reactionEmojis"
								/>
							</span>
							<span>{{ number(item.count) }}</span>
						</li>
					</ol>
					<template v-if="group.example">
						<p :class="$style.exampleTitle">
							<MkReactionIcon
								:reaction="group.items[0].reaction"
								:custom-emojis="review.reactionEmojis"
							/>
							{{ i18n.t("_yearReview.example", { note: i18n.ts.note }) }}
						</p>
						<XNote :class="$style.note" :note="group.example" />
					</template>
				</section>

				<section v-if="review.users.length > 0" :class="$style.card">
					<h2>{{ t.users }}</h2>
					<ol :class="$style.users">
						<li v-for="item in review.users" :key="item.user.id">
							<MkA :to="userPage(item.user)" :class="$style.user">
								<MkAvatar
									:class="$style.userAvatar"
									:user="item.user"
									:disable-link="true"
								/>
								<span :class="$style.userBody">
									<span :class="$style.userName">
										<MkUserName :user="item.user" />
									</span>
									<span :class="$style.sub">{{ interactionText(item) }}</span>
								</span>
							</MkA>
						</li>
					</ol>
				</section>

				<section
					v-for="chart in charts"
					:key="chart.label"
					:class="$style.card"
				>
					<h2>{{ chart.label }}</h2>
					<div :class="$style.bars">
						<div
							v-for="(value, i) in chart.values"
							:key="i"
							:class="$style.barColumn"
							:title="`${i + chart.offset}${chart.unit}: ${number(value)}`"
						>
							<div
								:class="$style.bar"
								:style="{
									// 下の目盛りの高さ（1.5em）を除いた範囲で、値に比例させる
									height: `calc((100% - 1.5em) * ${value / chart.max})`,
								}"
							></div>
							<span>{{
								i % chart.labelEvery === 0 ? i + chart.offset : ""
							}}</span>
						</div>
					</div>
				</section>

				<section :class="[$style.card, $style.image]">
					<h2>{{ t.image }}</h2>
					<MkSwitch v-if="review.users.length > 0" v-model="imageWithUsers">
						{{ t.imageWithUsers }}
						<template #caption>{{ t.imageWithUsersCaption }}</template>
					</MkSwitch>
					<img v-if="image" :src="image.url" :alt="t.image" />
					<div :class="$style.actions">
						<template v-if="image">
							<MkButton primary rounded @click="downloadImage">
								<i class="ph-download-simple ph-bold ph-lg"></i>
								{{ t.imageDownload }}
							</MkButton>
							<MkButton rounded @click="postImage">
								<i class="ph-pencil-line ph-bold ph-lg"></i> {{ t.imagePost }}
							</MkButton>
						</template>
						<MkButton
							v-else
							primary
							rounded
							:disabled="creatingImage"
							@click="makeImage"
						>
							<i class="ph-image ph-bold ph-lg"></i>
							{{ creatingImage ? t.imageCreating : t.imageCreate }}
						</MkButton>
					</div>
				</section>

				<div :class="$style.actions">
					<MkButton rounded @click="post">
						<i class="ph-pencil-line ph-bold ph-lg"></i> {{ t.post }}
					</MkButton>
					<MkButton
						v-if="canCreate"
						rounded
						:disabled="processing"
						@click="start"
					>
						<i class="ph-arrows-clockwise ph-bold ph-lg"></i> {{ t.restart }}
					</MkButton>
				</div>
				<p v-if="processing" :class="$style.sub">{{ t.processing }}</p>
				<p :class="$style.sub">
					{{ i18n.t("_yearReview.note", { time: aggregatedAt }) }}
				</p>
			</div>
		</MkSpacer>
	</MkStickyContainer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 1 年間の活動をまとめて見せる「今年の振り返り」ページ。
 * 作れるのは年末年始だけで、作ってあるものは期間後も URL から見られる。
 *
 * @remarks
 * - 集計と期間の判定はサーバーが行う。集計はボタンを押すと裏側で始まり、ページを閉じても進む。
 *   終わると通知が届く。開いたままなら、終わりしだい結果に切り替わる。
 * - 投稿ボタンは投稿フォームに文章を入れるだけで、勝手に投稿はしない。
 *   関わったユーザーの名前は、相手に通知や迷惑がかからないよう文章に含めない。
 * - 画像は {@link createYearReviewImage} が端末の中で作る。
 *
 * @public
 */
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from "vue";
import MkSwitch from "@/components/form/switch.vue";
import MkButton from "@/components/MkButton.vue";
import MkReactionIcon from "@/components/MkReactionIcon.vue";
import XNote from "@/components/MkNote.vue";
import XHero from "@/components/MkYearReviewHero.vue";
import { $i } from "@/account";
import number from "@/filters/number";
import { userPage } from "@/filters/user";
import { i18n } from "@/i18n";
import * as os from "@/os";
import { definePageMetadata } from "@/scripts/page-metadata";
import { uploadFile } from "@/scripts/upload";
import { createYearReviewImage } from "@/scripts/year-review-image";
import { getYearReviewLinkYear } from "@/scripts/year-review-period";
import { getYearReviewRank } from "@/scripts/year-review-rank";
import type {
	ReactionCount,
	YearReview,
	YearReviewResponse,
} from "@/scripts/year-review-types";
import { defaultStore } from "@/store";

const t = i18n.ts._yearReview;

const state = ref<"loading" | "ready" | "error">("loading");
const review = shallowRef<YearReview | null>(null);
/** 集計が待機中か実行中かどうか */
const processing = ref(false);
/** 新しく作ったり、集計し直したりできる期間かどうか */
const canCreate = ref(false);
/** リアクションと、よく関わったユーザーの集計に bot を含めるかどうか */
const includeBots = ref(false);
/** いま表示している結果を見分ける印。集計した日時と bot を含めるかどうか */
let shownKey: string | null = null;

/** サーバー全体の投稿に占める割合（%）。小さい値でも 0 にならないよう有効数字 2 桁で表す */
const share = computed(() => {
	const r = review.value;
	if (!r || r.serverNotesCount <= 0 || r.notesCount === 0) return null;
	const percent = Math.min(100, (r.notesCount / r.serverNotesCount) * 100);
	return percent < 0.001 ? "0.001 未満" : String(Number(percent.toPrecision(2)));
});

/** 投稿数で決まる称号の名前と説明 */
const rank = computed(() => {
	const key = getYearReviewRank(review.value!.notesCount);
	return {
		name: t._ranks[key].name,
		description: i18n.t(`_yearReview._ranks.${key}.description`, {
			note: i18n.ts.note,
		}),
	};
});

const numbers = computed(() => {
	const r = review.value!;
	const items = [
		{ label: t.replies, value: number(r.repliesCount) },
		{ label: t.renotes, value: number(r.renotesCount) },
		{ label: t.files, value: number(r.filesCount) },
		{ label: i18n.ts.notesPostDays, value: number(r.activeDays) },
	];
	if (r.busiestDay) {
		const [, month, day] = r.busiestDay.date.split("-").map(Number);
		items.push({
			label: i18n.t("_yearReview.busiestDay", {
				n: number(r.busiestDay.count),
			}),
			value: `${month}/${day}`,
		});
	}
	return items;
});

const reactionGroups = computed(() => {
	const r = review.value!;
	return [
		{
			label: t.sentReactions,
			total: r.sentReactionsCount,
			items: r.sentReactions,
			example: r.exampleNote,
		},
		{
			label: t.receivedReactions,
			total: r.receivedReactionsCount,
			items: r.receivedReactions,
			example: null,
		},
	].filter((group) => group.items.length > 0);
});

const aggregatedAt = computed(() =>
	new Date(review.value!.aggregatedAt).toLocaleString(),
);

/** 関わりの内訳を、0 回のものを除いて文章にする */
function interactionText(item: YearReview["users"][number]): string {
	return [
		item.replies > 0 &&
			i18n.t("_yearReview.replyTimes", { n: number(item.replies) }),
		item.reactions > 0 &&
			i18n.t("_yearReview.reactionTimes", { n: number(item.reactions) }),
	]
		.filter(Boolean)
		.join("・");
}

const charts = computed(() => {
	const r = review.value!;
	if (r.notesCount === 0) return [];
	const note = i18n.ts.note;
	return [
		{
			label: i18n.t("_yearReview.monthly", { note }),
			values: r.monthly,
			offset: 1,
			unit: "月",
			labelEvery: 1,
		},
		{
			label: i18n.t("_yearReview.hourly", { note }),
			values: r.hourly,
			offset: 0,
			unit: "時",
			labelEvery: 3,
		},
	].map((chart) => ({ ...chart, max: Math.max(...chart.values, 1) }));
});

//#region 読み込みと集計
/** 集計が終わったかを確かめる間隔 */
const POLL_INTERVAL_MS = 5000;

let pollTimer: number | undefined;
let isUnmounted = false;

/** 保存済みの振り返りを読み込む。集計中なら、終わるまで一定の間隔で読み直す */
async function load() {
	window.clearTimeout(pollTimer);
	const requested = includeBots.value;
	/** 待っている間に切り替えられたら、この応答は使わない（切り替えたときの読み込みに任せる） */
	const isStale = () => isUnmounted || requested !== includeBots.value;
	try {
		const res = (await os.api("i/year-review", {
			includeBots: requested,
		})) as YearReviewResponse;
		if (isStale()) return;
		// 集計中に読み直すたびに投稿の表示を作り直さないよう、違う結果のときだけ差し替える
		const key = res.review && `${res.review.aggregatedAt}:${requested}`;
		if (key !== shownKey) {
			shownKey = key;
			review.value = res.review;
			clearImage();
		}
		processing.value = res.processing;
		canCreate.value = res.canCreate;
		state.value = "ready";
	} catch {
		if (isStale()) return;
		// 集計を待っている間の一時的な通信の失敗では、画面をエラーにしない
		if (!processing.value) state.value = "error";
	}
	if (processing.value) pollTimer = window.setTimeout(load, POLL_INTERVAL_MS);
}

// 両方の結果が保存されているので、集計し直さずに読み直すだけで切り替わる
watch(includeBots, load);

/** 集計を始める。すでに結果があれば、新しい結果ができるまで前の結果を表示しておく */
async function start() {
	try {
		await os.apiWithDialog("i/year-review/start", {});
		// もう作ったので、大晦日に上部へ出すリンクを消す
		const year = getYearReviewLinkYear();
		if (year != null) defaultStore.set("yearReviewLinkHiddenYear", year);
	} catch {
		// 失敗した理由は apiWithDialog が表示する
		return;
	}
	if (isUnmounted) return;
	processing.value = true;
	window.clearTimeout(pollTimer);
	pollTimer = window.setTimeout(load, POLL_INTERVAL_MS);
}
//#endregion

//#region 画像
const image = ref<{ blob: Blob; url: string } | null>(null);
const creatingImage = ref(false);
/** 相手の名前とアイコンが広まるので、載せるかどうかは本人に選んでもらう */
const imageWithUsers = ref(false);

/** 作った画像を捨てる */
function clearImage() {
	if (image.value) URL.revokeObjectURL(image.value.url);
	image.value = null;
}

// 選び直したら、前の設定で作った画像を保存してしまわないように消す
watch(imageWithUsers, clearImage);

/** 画像を作って表示する */
async function makeImage() {
	creatingImage.value = true;
	try {
		const blob = await createYearReviewImage({
			review: review.value!,
			user: $i!,
			rank: rank.value,
			share: share.value,
			withUsers: imageWithUsers.value,
		});
		if (isUnmounted) return;
		clearImage();
		image.value = { blob, url: URL.createObjectURL(blob) };
	} catch (err) {
		console.error(err);
		os.alert({ type: "error", text: t.imageFailed });
	} finally {
		creatingImage.value = false;
	}
}

const imageName = computed(() => `mkkey-${review.value!.year}.png`);

/** 画像を端末に保存する */
function downloadImage() {
	const a = document.createElement("a");
	a.href = image.value!.url;
	a.download = imageName.value;
	a.click();
}

/** 画像をドライブに入れ、添付した投稿フォームを開く */
async function postImage() {
	const file = await uploadFile(
		new File([image.value!.blob], imageName.value, { type: "image/png" }),
		defaultStore.state.uploadFolder,
		imageName.value,
		true,
	);
	os.post({
		instant: true,
		initialText: `#mkkey${review.value!.year}`,
		initialFiles: [file],
	});
}
//#endregion

/** 振り返りの内容を入れた投稿フォームを開く */
function post() {
	const r = review.value!;
	const line = (label: string, total: number, items: ReactionCount[]) =>
		items.length === 0
			? null
			: `${label}: ${number(total)} ${items
					// ローカルの絵文字は `:name@.:` の形で届くので、本文で使える `:name:` に直す
					.map((x) => x.reaction.replace("@.:", ":"))
					.join(" ")}`;
	os.post({
		// 書きかけの下書きで文章が上書きされないようにする
		instant: true,
		initialText: [
			i18n.t("_yearReview.heading", { year: r.year }),
			"",
			`${i18n.ts.notes}: ${number(r.notesCount)}`,
			`${t.rank}: ${rank.value.name}`,
			line(t.sentReactions, r.sentReactionsCount, r.sentReactions),
			line(t.receivedReactions, r.receivedReactionsCount, r.receivedReactions),
			"",
			`#mkkey${r.year}`,
		]
			.filter((x) => x != null)
			.join("\n"),
	});
}

onMounted(load);

onUnmounted(() => {
	isUnmounted = true;
	window.clearTimeout(pollTimer);
	clearImage();
});

definePageMetadata({
	title: i18n.ts.yearReview,
	icon: "ph-confetti ph-bold ph-lg",
});
</script>

<style lang="scss" module>
.message {
	text-align: center;
}

.root {
	display: grid;
	gap: var(--margin);
}

.card {
	background: var(--panel);
	border-radius: var(--radius);
	padding: 1.25rem;
	min-width: 0;

	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.1em;
	}
}

.sub {
	font-size: 0.85em;
	opacity: 0.7;
}

.numbers {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
	gap: 1rem;
	text-align: center;

	b {
		display: block;
		font-size: 1.5em;
	}

	span {
		font-size: 0.85em;
		opacity: 0.7;
	}
}

.note {
	border: solid 1px var(--divider);
	border-radius: var(--radius);
}

.count {
	margin-left: 0.5em;
	color: var(--accent);
}

.reactions,
.users {
	list-style: none;
	margin: 0;
	padding: 0;
}

.reactions {
	display: flex;
	flex-wrap: wrap;
	align-items: end;
	gap: 0.75rem 1.25rem;

	li {
		display: grid;
		justify-items: center;
		gap: 0.25rem;
		font-size: 0.85em;
	}

	/* 1 位だけ大きく見せる */
	li:first-child .reaction {
		font-size: 3.2rem;
	}
}

/* 絵文字の高さは文字の大きさに比例するので、文字の大きさで調整する */
.reaction {
	font-size: 1.8rem;
	line-height: 1.25;
}

.users {
	display: grid;
	/* 長い名前で列が画面より広がらないようにする */
	grid-template-columns: minmax(0, 1fr);
	gap: 0.5rem;
}

.user {
	display: flex;
	align-items: center;
	gap: 0.75rem;
}

.userAvatar {
	flex-shrink: 0;
	width: 2.75rem;
	height: 2.75rem;
}

.userBody {
	display: grid;
	min-width: 0;
}

.userName {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.bars {
	display: flex;
	gap: 0.2rem;
}

.barColumn {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	justify-content: flex-end;
	height: 8rem;
	text-align: center;
	font-size: 0.75em;

	> span {
		flex-shrink: 0;
		height: 1.5em;
		line-height: 1.5em;
		/* 2 桁の目盛りが細い棒の幅で折り返さないようにする */
		white-space: nowrap;
	}
}

.bar {
	flex-shrink: 0;
	min-height: 1px;
	background: var(--accent);
	border-radius: 0.2rem 0.2rem 0 0;
}

.exampleTitle {
	margin: 1.25rem 0 0.5rem;
}

.image {
	display: grid;
	gap: 1rem;

	h2 {
		margin: 0;
	}

	img {
		justify-self: center;
		width: 100%;
		max-width: 24rem;
		border-radius: var(--radius);
	}
}

.actions {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 0.75rem;
}
</style>
