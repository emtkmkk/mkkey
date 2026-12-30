<template>
	<section
		ref="root"
		:class="[$style.root, { [$style.settled]: settled, [$style.animated]: animated }]"
		@click="settle"
	>
		<MkAvatar :class="$style.avatar" :user="$i" :disable-link="true" />
		<div :class="$style.title">
			{{ i18n.t("_yearReview.heading", { year }) }}
		</div>
		<!-- 動いている途中の数字は読み上げず、最後の数字だけを伝える -->
		<div :class="$style.count" :aria-label="number(notesCount)">
			{{ number(count) }}
		</div>
		<div>{{ i18n.ts.notes }}</div>
		<div v-if="share" :class="[$style.share, $style.afterSettled]">
			{{ i18n.t("_yearReview.serverShare", {
				note: i18n.ts.note,
				percent: share,
			}) }}
		</div>
		<div :class="$style.rank">
			<span>{{ i18n.ts._yearReview.rank }}</span>
			<b :aria-label="finalRank.name">
				{{ rank.name }}
				<span v-if="settled && animated" :class="$style.burst" aria-hidden="true">
					<i v-for="(piece, i) in pieces" :key="i" :style="piece"></i>
				</span>
			</b>
		</div>
		<div :class="$style.afterSettled">{{ finalRank.description }}</div>
	</section>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 「今年の振り返り」の先頭のカード。投稿数を 0 から増やし、称号を順に切り替えて見せる。
 *
 * @remarks
 * - 回っている間は投稿数と称号の名前だけを変える。説明と割合は、結果が先に分からないよう確定後に出す。
 * - 説明の場所は最初から空けておき、確定したときに下の内容がずれないようにする。
 * - 押すとすぐに確定する。
 * - 動きを減らす設定の人には、紙吹雪・光・拡大を出さない。数字と称号の切り替わりは、
 *   画面の中を物が動くわけではないので残し、確定したことは称号の枠の塗りつぶしで伝える。
 *
 * @public
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { $i } from "@/account";
import number from "@/filters/number";
import { i18n } from "@/i18n";
import { reducedMotion } from "@/scripts/reduced-motion";
import {
	getRollingCount,
	getRollLength,
	getYearReviewRank,
} from "@/scripts/year-review-rank";
import { defaultStore } from "@/store";

const props = defineProps<{
	year: number;
	notesCount: number;
	/** サーバー全体の投稿に占める割合（%）。出さないときは null */
	share: string | null;
}>();

/** 称号 1 つ分の区間にかける時間 */
const SEGMENT_MS = 420;

/** 確定したときに飛び散る紙片の数 */
const PIECES = 28;

/** 紙吹雪などの、動きのある演出を出すかどうか */
const animated = defaultStore.state.animation && !reducedMotion();

const count = ref(0);
const settled = ref(false);
let frame: number | undefined;

const ranks = i18n.ts._yearReview._ranks;
const rank = computed(() => ranks[getYearReviewRank(count.value)]);
const finalRank = computed(() => {
	const key = getYearReviewRank(props.notesCount);
	return {
		name: ranks[key].name,
		description: i18n.t(`_yearReview._ranks.${key}.description`, {
			note: i18n.ts.note,
		}),
	};
});

/** 紙片の飛ぶ向きと色。円状に散らし、距離だけ少しずつ変える */
const pieces = Array.from({ length: PIECES }, (_, i) => {
	const angle = (i / PIECES) * Math.PI * 2;
	const distance = 90 + ((i * 37) % 70);
	return {
		"--x": `${Math.round(Math.cos(angle) * distance * 1.5)}px`,
		"--y": `${Math.round(Math.sin(angle) * distance)}px`,
		"--r": `${(i * 97) % 360}deg`,
		background: `hsl(${(i * 47) % 360} 85% 62%)`,
	};
});

/** 最後の数字で止め、確定の演出を出す */
function settle() {
	if (frame != null) window.cancelAnimationFrame(frame);
	frame = undefined;
	count.value = props.notesCount;
	settled.value = true;
}

/** 0 から数え始める */
function roll() {
	if (frame != null) window.cancelAnimationFrame(frame);
	const length = getRollLength(props.notesCount);
	if (length === 0) {
		settle();
		return;
	}
	settled.value = false;
	count.value = 0;
	let startedAt: number | undefined;
	const step = (now: number) => {
		startedAt ??= now;
		const position = (now - startedAt) / SEGMENT_MS;
		if (position >= length) {
			settle();
			return;
		}
		count.value = getRollingCount(props.notesCount, position);
		frame = window.requestAnimationFrame(step);
	};
	frame = window.requestAnimationFrame(step);
}

onMounted(roll);

// 集計し直して数が変わったときも、もう一度見せる
watch(() => props.notesCount, roll);

onBeforeUnmount(() => {
	if (frame != null) window.cancelAnimationFrame(frame);
});
</script>

<style lang="scss" module>
.root {
	position: relative;
	/* 飛び散った紙片で、横にスクロールできるようにならないようにする */
	overflow: hidden;
	padding: 1.25rem;
	border-radius: var(--radius);
	text-align: center;
	color: var(--fgOnAccent);
	background: linear-gradient(135deg, var(--buttonGradateA), var(--buttonGradateB));
}

.avatar {
	width: 4.5rem;
	height: 4.5rem;
}

.title {
	margin-top: 0.5rem;
	font-weight: bold;
}

.count {
	font-size: 3.5em;
	font-weight: 800;
	line-height: 1.2;
	font-variant-numeric: tabular-nums;
}

.share {
	font-size: 0.85em;
}

.rank {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 0.25rem 0.75rem;
	margin: 1rem 0 0.5rem;

	b {
		position: relative;
		padding: 0.2em 0.9em;
		border: solid 2px currentColor;
		border-radius: 999px;
		font-size: 1.3em;
	}
}

.afterSettled {
	visibility: hidden;
}

.settled .afterSettled {
	visibility: visible;
}

.settled .rank b {
	color: var(--accent);
	background: var(--fgOnAccent);
	border-color: var(--fgOnAccent);
}

.burst {
	position: absolute;
	top: 50%;
	left: 50%;
	pointer-events: none;

	i {
		position: absolute;
		width: 0.5rem;
		height: 0.3rem;
		margin: -0.15rem 0 0 -0.25rem;
		border-radius: 1px;
		opacity: 0;
		animation: burst 1.3s cubic-bezier(0.15, 0.8, 0.4, 1) both;
	}
}

.settled.animated {
	.count {
		animation: pop 0.6s cubic-bezier(0.2, 1.6, 0.4, 1);
	}

	.rank b {
		animation: stamp 0.55s cubic-bezier(0.2, 1.4, 0.4, 1);
	}

	.afterSettled {
		animation: appear 0.6s 0.35s both;
	}

	/* カード全体を一瞬だけ光らせる */
	&::after {
		content: "";
		position: absolute;
		inset: 0;
		background: #fff;
		opacity: 0;
		pointer-events: none;
		animation: flash 0.6s ease-out;
	}
}

@keyframes pop {
	0% {
		transform: scale(1);
	}
	40% {
		transform: scale(1.18);
	}
	100% {
		transform: scale(1);
	}
}

@keyframes stamp {
	0% {
		transform: scale(2.2);
		opacity: 0;
	}
	100% {
		transform: scale(1);
		opacity: 1;
	}
}

@keyframes appear {
	0% {
		transform: translateY(0.5rem);
		opacity: 0;
	}
	100% {
		transform: none;
		opacity: 1;
	}
}

@keyframes flash {
	0% {
		opacity: 0.75;
	}
	100% {
		opacity: 0;
	}
}

@keyframes burst {
	0% {
		transform: none;
		opacity: 1;
	}
	60% {
		opacity: 1;
	}
	100% {
		transform: translate(var(--x), var(--y)) rotate(var(--r));
		opacity: 0;
	}
}
</style>
