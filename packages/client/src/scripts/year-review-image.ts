/**
 * @packageDocumentation
 *
 * 「今年の振り返り」を 1 枚の縦長の画像にする。
 *
 * @remarks
 * - 画面の表示とは別に、画像専用の配置を canvas に描く。背景の配色も、テーマに左右されないよう固定する。
 * - 他のドメインの画像をそのまま描くと画像として取り出せなくなるため、このサーバーの `/proxy` を通して読む。
 * - 読めなかった絵文字は代わりの画像にする。画像 1 つの失敗で全体を失敗にしない。
 * - 注目を集めた投稿の添付画像も小さく載せる。CW の付いた投稿と、閲覧注意の画像は載せない。
 * NOTE: 動く絵文字は静止画になる。投稿の MFM の装飾は省き、文字と絵文字だけを描く。
 *
 * @public
 */
import type { DriveFile } from "calckey-js/built/entities";
import * as mfm from "mfm-js";
import { host, url as siteUrl } from "@/config";
import number from "@/filters/number";
import { i18n } from "@/i18n";
import { emojiMap } from "@/instance";
import {
	type AttachedEmojiSource,
	toAttachedEmojiList,
} from "@/scripts/attached-emojis";
import { getProxiedImageUrl } from "@/scripts/media-proxy";
import { char2filePath } from "@/scripts/twemoji-base";
import type { ReactionCount, YearReview } from "@/scripts/year-review-types";

//#region 定数
/** 画像の横幅。縦は内容に合わせて決める */
const WIDTH = 1080;

/** 画像の端からの余白 */
const PADDING = 64;

/** 中身を描ける横幅 */
const INNER_WIDTH = WIDTH - PADDING * 2;

/** 下描き用の canvas の高さ。すべての項目を載せても収まる大きさ */
const MAX_HEIGHT = 2600;

/** 文字の色 */
const TEXT_COLOR = "#26233a";

/** 読めなかった画像の代わり */
const FALLBACK_IMAGE = "/static-assets/user-unknown.png";

/** 注目を集めた投稿の本文を描く最大の行数 */
const NOTE_MAX_LINES = 5;

/** 注目を集めた投稿の添付画像を載せる最大の枚数 */
const THUMBNAILS_LIMIT = 4;

/** 添付画像が 1 枚だけのときの、最大の横幅と高さ */
const SINGLE_THUMBNAIL_SIZE = { width: 520, height: 320 };

/** 添付画像が 2 枚以上のときの、正方形の一辺 */
const THUMBNAIL_SIZE = 220;

/** 画像に載せるユーザーの人数 */
const USERS_LIMIT = 3;
//#endregion

/** 本文を分けたもの。文字か、絵文字の画像 */
type Token = { text: string } | { src: string };

/** 画像に載せる内容 */
export type YearReviewImageOptions = {
	review: YearReview;
	/** 本人 */
	user: { name: string | null; username: string; avatarUrl: string };
	/** 称号の名前と説明 */
	rank: { name: string; description: string };
	/** サーバー全体の投稿に占める割合（%）。無ければ描かない */
	share: string | null;
	/** よく関わったユーザーを載せるかどうか */
	withUsers: boolean;
};

//#region 画像の読み込み
/**
 * canvas に描ける形で画像を読み込む。
 *
 * @param src - 画像の URL
 * @returns 読み込んだ画像
 * @throws 読み込めなかったとき
 */
function loadImageStrict(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error(`failed to load ${src}`));
		img.src = src;
	});
}

/**
 * 画像を読み込む。読めなければ代わりの画像にする。
 *
 * @param src - 画像の URL
 * @returns 読み込んだ画像。代わりの画像も読めなければ null
 */
async function loadImage(src: string): Promise<HTMLImageElement | null> {
	const own = src.startsWith("/") || src.startsWith(`${siteUrl}/`);
	try {
		if (src.startsWith("/twemoji/")) {
			// NB: Firefox は、大きさの書かれていない SVG を canvas に描けない
			const res = await window.fetch(src);
			if (!res.ok) throw new Error(`failed to load ${src}`);
			const svg = (await res.text()).replace(
				/<svg(?![^>]*\swidth=)/,
				'<svg width="144" height="144"',
			);
			return await loadImageStrict(
				`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
			);
		}
		return await loadImageStrict(own ? src : getProxiedImageUrl(src));
	} catch {
		return await loadImageStrict(FALLBACK_IMAGE).catch(() => null);
	}
}

/**
 * 絵文字の画像の URL を返す。
 *
 * @param emoji - Unicode の絵文字、または `:name:` / `:name@host:` / `:name@.:`
 * @param attached - 投稿や集計結果に付いて届いた絵文字
 * @returns 画像の URL。見つからなければ代わりの画像
 */
function emojiUrl(emoji: string, attached: AttachedEmojiSource): string {
	if (!emoji.startsWith(":")) return char2filePath(emoji);
	const full = emoji.slice(1, -1);
	const name = full.replace(/@\.$/, "");
	return (
		toAttachedEmojiList(attached).find(
			(x) => x.name === full || x.name === name,
		)?.url ??
		emojiMap.value.get(name.toLowerCase())?.url ??
		FALLBACK_IMAGE
	);
}
//#endregion

//#region 本文の分解
/**
 * MFM の装飾を外し、文字と絵文字の並びにする。
 *
 * @param text - 本文
 * @param emojis - 投稿に付いて届いた絵文字
 * @returns 文字と絵文字の並び
 */
function tokenize(text: string, emojis: AttachedEmojiSource): Token[] {
	const tokens: Token[] = [];
	const walk = (nodes: mfm.MfmNode[]) => {
		for (const node of nodes) {
			const props = (node.props ?? {}) as Record<string, any>;
			if (node.type === "unicodeEmoji") {
				tokens.push({ src: char2filePath(props.emoji) });
			} else if (node.type === "emojiCode") {
				tokens.push({ src: emojiUrl(`:${props.name}:`, emojis) });
			} else if (node.type === "hashtag") {
				tokens.push({ text: `#${props.hashtag}` });
			} else if (node.children && node.children.length > 0) {
				walk(node.children as mfm.MfmNode[]);
			} else {
				tokens.push({
					text:
						props.text ??
						props.acct ??
						props.url ??
						props.code ??
						props.formula ??
						props.content ??
						"",
				});
			}
		}
	};
	walk(mfm.parse(text));
	return tokens;
}

/**
 * 表示名から `:name:` 形式の絵文字を除く。
 *
 * @param user - ユーザー
 * @returns 文字だけの名前。何も残らなければユーザー名
 */
function plainName(user: { name?: string | null; username: string }): string {
	return (
		(user.name ?? "").replace(/:[\w+-]+(?:@[\w.-]+)?:/g, "").trim() ||
		user.username
	);
}
//#endregion

/**
 * 「今年の振り返り」の画像を作る。
 *
 * @param options - 載せる内容
 * @returns PNG 画像
 * @throws canvas が使えない、または画像として取り出せないとき
 * @public
 */
export async function createYearReviewImage(
	options: YearReviewImageOptions,
): Promise<Blob> {
	const { review, user, rank, share, withUsers } = options;
	const t = i18n.ts._yearReview;
	const topNote = review.topNote;
	const users = withUsers ? review.users.slice(0, USERS_LIMIT) : [];
	await document.fonts.ready;

	//#region 画像をまとめて読み込む
	const noteTokens: Token[] = topNote
		? tokenize(topNote.cw ?? topNote.text ?? "", topNote.emojis)
		: [];
	const noteReactions: { src: string; count: number }[] = Object.entries(
		(topNote?.reactions ?? {}) as Record<string, number>,
	)
		.filter(([, count]) => count > 0)
		.sort((a, b) => b[1] - a[1])
		.slice(0, 6)
		.map(([reaction, count]) => ({
			src: emojiUrl(reaction, topNote.reactionEmojis),
			count,
		}));
	const toImages = (items: ReactionCount[]) =>
		items.map((x) => ({
			src: emojiUrl(x.reaction, review.reactionEmojis),
			count: x.count,
		}));
	const sent = toImages(review.sentReactions);
	const received = toImages(review.receivedReactions);

	const images = new Map<string, HTMLImageElement | null>();
	const sources = [
		user.avatarUrl,
		...noteTokens.flatMap((x) => ("src" in x ? [x.src] : [])),
		...[...noteReactions, ...sent, ...received].map((x) => x.src),
		...users.map((x) => x.user.avatarUrl as string),
	];
	await Promise.all(
		[...new Set(sources)].map(async (src) => {
			images.set(src, await loadImage(src));
		}),
	);

	// 隠してある画像が、保存した画像で見えてしまわないようにする。読めなかったものは件数だけで伝える
	const thumbnails =
		topNote == null || topNote.cw != null
			? []
			: (
					await Promise.all(
						((topNote.files ?? []) as DriveFile[])
							.filter((x) => x.type.startsWith("image/") && !x.isSensitive)
							.slice(0, THUMBNAILS_LIMIT)
							.map((x) => {
								const src = x.thumbnailUrl ?? x.url;
								return loadImageStrict(
									src.startsWith(`${siteUrl}/`) ? src : getProxiedImageUrl(src),
								).catch(() => null);
							}),
					)
			  ).filter((x): x is HTMLImageElement => x != null);
	//#endregion

	// 高さは描き終わるまで決まらないので、透明な下描きに描いてから、背景の付いた本番へ写す
	const draft = document.createElement("canvas");
	draft.width = WIDTH;
	draft.height = MAX_HEIGHT;
	const ctx = draft.getContext("2d");
	if (!ctx) throw new Error("canvas is not available");
	const fontFamily = getComputedStyle(document.body).fontFamily;
	ctx.fillStyle = TEXT_COLOR;
	ctx.textBaseline = "middle";

	//#region 描画の部品
	const setFont = (size: number, weight = 400) => {
		ctx.font = `${weight} ${size}px ${fontFamily}`;
	};

	/** 幅に収まるよう、長い文字の終わりを「…」にする */
	const fit = (text: string, width: number) => {
		if (ctx.measureText(text).width <= width) return text;
		const chars = Array.from(text);
		while (
			chars.length > 0 &&
			ctx.measureText(`${chars.join("")}…`).width > width
		) {
			chars.pop();
		}
		return `${chars.join("")}…`;
	};

	/**
	 * 幅に収まるように行を分ける。文字は省略しない。
	 *
	 * できるだけ文の終わりで分け、1 文が幅に収まらないときだけ途中で分ける。
	 */
	const wrap = (text: string, width: number) => {
		const lines: string[] = [];
		let line = "";
		for (const sentence of text.match(/.+?(?:[。！？!?…]+|$)/gu) ?? [text]) {
			if (ctx.measureText(line + sentence).width <= width) {
				line += sentence;
				continue;
			}
			if (line) lines.push(line);
			line = "";
			for (const char of Array.from(sentence)) {
				if (line && ctx.measureText(line + char).width > width) {
					lines.push(line);
					line = "";
				}
				line += char;
			}
		}
		if (line) lines.push(line);
		return lines;
	};

	/** 縦横比を保ち、枠の中に収めて描く。描いた幅を返す */
	const drawContained = (
		src: string,
		x: number,
		centerY: number,
		maxWidth: number,
		maxHeight: number,
	) => {
		const img = images.get(src);
		if (!img) return 0;
		const scale = Math.min(maxWidth / img.width, maxHeight / img.height);
		const width = img.width * scale;
		const height = img.height * scale;
		ctx.drawImage(img, x, centerY - height / 2, width, height);
		return width;
	};

	/** 縦横比を保ち、枠を埋めるように中央を切り出して描く */
	const drawCovered = (
		img: HTMLImageElement,
		x: number,
		y: number,
		width: number,
		height: number,
	) => {
		const scale = Math.max(width / img.width, height / img.height);
		const sw = width / scale;
		const sh = height / scale;
		ctx.drawImage(
			img,
			(img.width - sw) / 2,
			(img.height - sh) / 2,
			sw,
			sh,
			x,
			y,
			width,
			height,
		);
	};

	/** アイコンを丸く切り抜いて描く */
	const drawAvatar = (src: string, x: number, y: number, size: number) => {
		const img = images.get(src);
		if (!img) return;
		ctx.save();
		ctx.beginPath();
		ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
		ctx.clip();
		drawCovered(img, x, y, size, size);
		ctx.restore();
	};

	/** 角の丸い四角の道筋を作る */
	const roundedRect = (
		x: number,
		y: number,
		width: number,
		height: number,
		radius: number,
	) => {
		ctx.beginPath();
		ctx.moveTo(x + radius, y);
		ctx.arcTo(x + width, y, x + width, y + height, radius);
		ctx.arcTo(x + width, y + height, x, y + height, radius);
		ctx.arcTo(x, y + height, x, y, radius);
		ctx.arcTo(x, y, x + width, y, radius);
		ctx.closePath();
	};

	/** すでに描いた中身の後ろに、白く透ける板を敷く */
	const drawPanelBehind = (top: number, bottom: number) => {
		ctx.save();
		ctx.globalCompositeOperation = "destination-over";
		ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
		roundedRect(PADDING - 24, top, INNER_WIDTH + 48, bottom - top, 28);
		ctx.fill();
		ctx.restore();
	};

	/** 絵文字と件数を横に並べる。1 位だけ大きくする */
	const drawReactions = (
		title: string,
		total: number,
		items: { src: string; count: number }[],
		top: number,
	) => {
		setFont(34, 700);
		ctx.fillText(title, PADDING, top + 50);
		const titleWidth = ctx.measureText(title).width;
		setFont(40, 800);
		ctx.fillText(number(total), PADDING + titleWidth + 24, top + 50);

		const bottom = top + 266;
		setFont(28, 700);
		ctx.textAlign = "center";
		// 1 位は 2 つ分の幅を使う
		const unit = INNER_WIDTH / 6;
		items.forEach((item, i) => {
			const width = i === 0 ? unit * 2 : unit;
			const left = i === 0 ? PADDING : PADDING + unit * (i + 1);
			const height = i === 0 ? 108 : 76;
			const img = images.get(item.src);
			const drawn = img
				? Math.min(width - 20, (img.width / img.height) * height)
				: 0;
			drawContained(
				item.src,
				left + (width - drawn) / 2,
				bottom - 60 - height / 2,
				width - 20,
				height,
			);
			ctx.fillText(number(item.count), left + width / 2, bottom - 32);
		});
		ctx.textAlign = "left";
		drawPanelBehind(top, bottom);
		return bottom + 28;
	};
	//#endregion

	let y = PADDING;

	//#region 名前・投稿数・称号
	drawAvatar(user.avatarUrl, PADDING, y, 116);
	setFont(42, 700);
	ctx.fillText(fit(plainName(user), INNER_WIDTH - 148), PADDING + 148, y + 36);
	setFont(32);
	ctx.fillText(
		i18n.t("_yearReview.heading", { year: review.year }),
		PADDING + 148,
		y + 86,
	);
	y += 116 + 24;

	setFont(150, 800);
	const count = number(review.notesCount);
	ctx.fillText(count, PADDING, y + 84);
	const countWidth = ctx.measureText(count).width;
	setFont(42, 700);
	ctx.fillText(i18n.ts.notes, PADDING + countWidth + 24, y + 120);
	y += 176;
	if (share) {
		setFont(30);
		ctx.fillText(
			i18n.t("_yearReview.serverShare", {
				note: i18n.ts.note,
				percent: share,
			}),
			PADDING,
			y + 16,
		);
		y += 48;
	}

	setFont(34);
	ctx.fillText(t.rank, PADDING, y + 48);
	const pillLeft = PADDING + ctx.measureText(t.rank).width + 28;
	setFont(42, 800);
	const pillWidth = ctx.measureText(rank.name).width + 64;
	ctx.fillText(rank.name, pillLeft + 32, y + 50);
	ctx.strokeStyle = TEXT_COLOR;
	ctx.lineWidth = 4;
	roundedRect(pillLeft, y + 12, pillWidth, 72, 36);
	ctx.stroke();
	y += 108;
	setFont(28);
	for (const line of wrap(rank.description, INNER_WIDTH)) {
		ctx.fillText(line, PADDING, y + 16);
		y += 40;
	}
	y += 24;
	//#endregion

	//#region 注目を集めた投稿
	if (topNote) {
		const top = y;
		setFont(30, 700);
		ctx.fillText(
			i18n.t("_yearReview.topNote", { note: i18n.ts.note }),
			PADDING,
			top + 46,
		);
		// 画像からでも元の投稿を探せるように、投稿の id を目立たない濃さで添える
		setFont(22);
		ctx.save();
		ctx.globalAlpha = 0.5;
		ctx.textAlign = "right";
		ctx.fillText(topNote.id, PADDING + INNER_WIDTH, top + 46);
		ctx.restore();
		y += 84;

		setFont(36);
		const lineHeight = 54;
		const right = PADDING + INNER_WIDTH;
		let x = PADDING;
		let line = 1;
		let isCut = false;
		/** 次の行へ移る。もう行が無ければ false */
		const nextLine = () => {
			if (line >= NOTE_MAX_LINES) return false;
			line++;
			x = PADDING;
			y += lineHeight;
			return true;
		};
		const pieces = noteTokens.flatMap((token): Token[] =>
			"src" in token
				? [token]
				: Array.from(token.text.replace(/\r/g, "")).map((text) => ({ text })),
		);
		for (const piece of pieces) {
			if ("text" in piece && piece.text === "\n") {
				if (nextLine()) continue;
				isCut = true;
				break;
			}
			const img = "src" in piece ? images.get(piece.src) : null;
			const width =
				"text" in piece
					? ctx.measureText(piece.text).width
					: img
					? Math.min(INNER_WIDTH, (img.width / img.height) * 44)
					: 0;
			// 最後の行は「…」を書く分を空けておく
			const limit = line >= NOTE_MAX_LINES ? right - 40 : right;
			if (x + width > limit && !nextLine()) {
				isCut = true;
				break;
			}
			if ("text" in piece) ctx.fillText(piece.text, x, y + lineHeight / 2);
			else drawContained(piece.src, x, y + lineHeight / 2, INNER_WIDTH, 44);
			x += width;
		}
		if (isCut) ctx.fillText("…", x, y + lineHeight / 2);
		if (noteTokens.length > 0) y += lineHeight;

		if (thumbnails.length > 0) {
			const single = thumbnails.length === 1 ? thumbnails[0] : null;
			const scale = single
				? Math.min(
						SINGLE_THUMBNAIL_SIZE.width / single.width,
						SINGLE_THUMBNAIL_SIZE.height / single.height,
				  )
				: 1;
			const width = single ? single.width * scale : THUMBNAIL_SIZE;
			const height = single ? single.height * scale : THUMBNAIL_SIZE;
			y += 12;
			thumbnails.forEach((img, i) => {
				const left = PADDING + i * (width + 16);
				ctx.save();
				roundedRect(left, y, width, height, 16);
				ctx.clip();
				drawCovered(img, left, y, width, height);
				ctx.restore();
			});
			y += height + 24;
		}

		// 載せきれなかったファイルがあるときだけ、全部で何件あるかを書く
		const fileCount = topNote.files?.length ?? 0;
		if (fileCount > thumbnails.length) {
			setFont(28);
			ctx.fillText(
				i18n.t("_yearReview.imageFiles", { n: number(fileCount) }),
				PADDING,
				y + 24,
			);
			y += 48;
		}

		if (noteReactions.length > 0) {
			setFont(30, 700);
			let left = PADDING;
			for (const item of noteReactions) {
				const label = number(item.count);
				const img = images.get(item.src);
				const width = img
					? Math.min(180, (img.width / img.height) * 48)
					: 0;
				const total = width + 10 + ctx.measureText(label).width;
				if (left + total > right) break;
				drawContained(item.src, left, y + 44, 180, 48);
				ctx.fillText(label, left + width + 10, y + 46);
				left += total + 30;
			}
			y += 84;
		} else {
			y += 24;
		}
		drawPanelBehind(top, y);
		y += 28;
	}
	//#endregion

	if (sent.length > 0) {
		y = drawReactions(t.sentReactions, review.sentReactionsCount, sent, y);
	}
	if (received.length > 0) {
		y = drawReactions(
			t.receivedReactions,
			review.receivedReactionsCount,
			received,
			y,
		);
	}

	//#region よく関わったユーザー
	if (users.length > 0) {
		const top = y;
		setFont(34, 700);
		ctx.fillText(t.users, PADDING, top + 50);
		const column = INNER_WIDTH / USERS_LIMIT;
		users.forEach((item, i) => {
			const center = PADDING + column * (i + 0.5);
			drawAvatar(item.user.avatarUrl, center - 60, top + 92, 120);
			setFont(28, 700);
			ctx.textAlign = "center";
			ctx.fillText(fit(plainName(item.user), column - 24), center, top + 242);
			ctx.textAlign = "left";
		});
		y += 280;
		drawPanelBehind(top, y);
		y += 28;
	}
	//#endregion

	setFont(30, 700);
	ctx.fillText(host, PADDING, y + 24);
	ctx.textAlign = "right";
	ctx.fillText(`#mkkey${review.year}`, PADDING + INNER_WIDTH, y + 24);
	y += 48 + PADDING / 2;

	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = Math.min(Math.ceil(y), MAX_HEIGHT);
	const output = canvas.getContext("2d")!;
	const gradient = output.createLinearGradient(0, 0, WIDTH, canvas.height);
	gradient.addColorStop(0, "#c4a7e7");
	gradient.addColorStop(1, "#f2c5bf");
	output.fillStyle = gradient;
	output.fillRect(0, 0, WIDTH, canvas.height);
	output.drawImage(draft, 0, 0);

	return await new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("failed to export image")),
			"image/png",
		);
	});
}
