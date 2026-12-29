/**
 * @packageDocumentation
 *
 * MFM のうち、表示側（`components/mfm.ts`）が直接は扱えない書き方を、扱える書き方へ変換する。
 *
 * @remarks
 * - 入力候補（`mfm-tags.ts`）には `$[c ]`・`$[daku ]`・`$[zip ]` など、変換しないと動かないものが含まれる
 * - 投稿は送信前に {@link preprocess} で変換する
 * - ページとギャラリーの文章は書いたまま保存し、表示するときに {@link preprocessForView} で変換する。
 *   ページの変数（`{名前}`）は表示のときに中身が決まるので、保存前には変換できないため
 *
 * @internal
 */
import * as mfm from "mfm-js";
import { defaultStore, noteActions } from "@/store";
import { expandKaTeXMacro } from "@/scripts/katex-macro";
import { str_to_mr } from "@/scripts/convert-mr";
import { zipText } from "@/scripts/mfm-zip";

/**
 * `$[time 日時]` を、時差に影響されない `$[unixtime 秒]` に変える
 *
 * @param node - 対象の要素。変換できるときは中身を書き換える
 * @returns 書き換えたかどうか
 * @internal
 */
function convertTimeNode(node: mfm.MfmNode): boolean {
	if (
		node.type !== "fn" ||
		(node.props.name !== "unixtime" && node.props.name !== "time")
	) {
		return false;
	}
	const text = mfm.toString(node.children ?? []);
	if (
		node.props.name !== "time" &&
		(!text || Number.isFinite(Number(text)))
	) {
		return false;
	}
	const date = Date.parse(text);
	if (!Number.isFinite(date)) return false;

	node.props.name = "unixtime";
	node.children = [
		{ type: "text", props: { text: String(Math.floor(date / 1000)) } },
	];
	return true;
}

/**
 * 文章の中の日時を、書いた人の時刻で確定させる
 *
 * @remarks
 * 書いたまま保存する文章（ページとギャラリー）を保存する直前に使う。
 * NB: 表示のときに変換すると、見る人の端末の時差で違う日時になる。
 *
 * @param text - 保存する文章
 * @returns 日時を確定させた文章。日時が無ければ元の文章をそのまま返す
 * @internal
 */
export function fixMfmTime(text: string): string {
	if (!/\$\[(unix)?time[ .]/.test(text)) return text;

	const nodes = mfm.parse(text);
	let changed = false;
	mfm.inspect(nodes, (node) => {
		if (convertTimeNode(node)) changed = true;
	});
	return changed ? mfm.toString(nodes) : text;
}

/**
 * 書いたまま保存されている文章を、表示できる MFM に変換する
 *
 * @param text - 保存されている文章
 * @returns 表示用の文章。変換が要る書き方が無ければ元の文章をそのまま返す
 * @internal
 */
export function preprocessForView(text: string): string {
	// 変換の対象は $[ ] の書き方だけ。無ければ元の文章に一切触らない
	return text.includes("$[") ? preprocess(text, false) : text;
}

/**
 * 投稿の前に、表示側が扱えない MFM を扱える書き方へ変換する
 *
 * @param text - 変換する文章
 * @param applyUserSettings - 句読点の置き換えや KaTeX マクロなど、今の利用者の設定も反映するか。
 *   NB: 他の人が書いた文章に使うときは false にする。見る人の設定で文章が変わってしまうため
 * @returns 変換後の文章
 * @internal
 */
export function preprocess(text: string, applyUserSettings = true): string {
	const parsedKaTeXMacro =
		localStorage.getItem("customKaTeXMacroParsed") ?? "{}";
	const maxNumberOfExpansions = 200; // to prevent infinite expansion loops

        let _text = text;
        let centerFlg = false;

	for (let i = 0; i < 50; i++) {
		let nodes = mfm.parse(_text);

		mfm.inspect(nodes, (node) => {
			if (applyUserSettings && defaultStore.state.enableCustomKaTeXMacro) {
				if (node["type"] === "mathInline" || node["type"] === "mathBlock") {
					node["props"]["formula"] = expandKaTeXMacro(
						node["props"]["formula"],
						parsedKaTeXMacro,
						maxNumberOfExpansions,
					);
				}
			}
			if (applyUserSettings && defaultStore.state.postReplaceMark && node.type === "text" && node.props.text) {
				node.props.text = node.props.text.replace(/([ぁ-んァ-ヶー一-龠々])(\.|．)/g, '$1。').replace(/([ぁ-んァ-ヶー一-龠々])(,|，)/g, '$1、')
			}
			if (node.type === "fn" && node.props.args?.fps) {
				let fpsnum;
				try {
					fpsnum = parseInt(node.props.args.fps?.replaceAll(/[^0-9.]+/g,""));
				} catch(e) {
					console.log(e);
				}
				if (fpsnum && !Number.isNaN(fpsnum)) {
					node.props.args.speed = (1/fpsnum).toFixed(17) + "s"
					delete node.props.args.fps
				}
			}
			if (node.type === "fn" && node.props.name === "zwsp") {
				node.type = "text";
				node.props.text = `​${mfm.toString(node.children)}`;
				node.children = undefined;
			}
			if (node.type === "fn" && node.props.name === "morse") {
				mfm.inspect(node.children, (x) => {
					if (x.type !== "text" || !x.props.text) return;
					x.props.text = str_to_mr(x.props.text);
				});
				node.type = "text";
				node.props.text = mfm.toString(node.children);
				node.children = undefined;
			}
			if (node.type === "fn" && node.props.name === "daku") {
				mfm.inspect(node.children, (x) => {
					if (x.type !== "text" || !x.props.text) return;
					x.props.text = x.props.text
						.split("")
						.map((x) => (/[\s　゛゜]/.test(x) ? x : `${x}゛`))
						.join("");
				});
				node.type = "text";
				node.props.text = mfm.toString(node.children);
				node.children = undefined;
			}
			if (node.type === "fn" && node.props.name === "handaku") {
				mfm.inspect(node.children, (x) => {
					if (x.type !== "text" || !x.props.text) return;
					x.props.text = x.props.text
						.split("")
						.map((x) => (/[\s　゛゜]/.test(x) ? x : `${x}゜`))
						.join("");
				});
				node.type = "text";
				node.props.text = mfm.toString(node.children);
				node.children = undefined;
			}
			if (node.type === "fn" && node.props.name === "space") {
				mfm.inspect(node.children, (x) => {
					if (x.type !== "text" || !x.props.text) return;
					x.props.text = x.props.text
						.split("")
						.map((x) => (/[\s　]/.test(x) ? x : `${x}　`))
						.join("")
						.replace(/(.*)　$/, "$1");
				});
				node.type = "text";
				node.props.text = mfm.toString(node.children);
				node.children = undefined;
			}
                        if (
                                node.type === "fn" &&
                                [
                                        "b",
                                        "s",
                                        "q",
                                        "i",
                                        "p",
                                        "c",
                                        "bold",
                                        "small",
                                        "quote",
                                        "italic",
                                        "strike",
                                        "plain",
                                        "center",
                                ].includes(node.props.name)
                        ) {
				if (node.props.name.length === 1) {
					node.props.name = node.props.name
						.replace(/^b$/, "bold")
						.replace(/^q$/, "quote")
						.replace(/^i$/, "italic")
						.replace(/^p$/, "plain")
						.replace(/^s$/, "small")
						.replace(/^c$/, "center")
				}
				node.type = node.props.name;
				node.props.name = undefined;
			}
                        if (node.type === "fn" && node.props.name === "sort") {
                                node.type = "text";
                                node.props.text = sortByCharCode(mfm.toString(node.children));
                                node.children = undefined;
                        }
                        if (node.type === "fn" && node.props.name === "unique") {
                                const soft = node.props.args?.soft != null;

                                node.type = "text";
                                node.props.text = uniqueText(mfm.toString(node.children), soft);
                                node.children = undefined;
                        }
                        // 繰り返しを記号に置き換え、対応表を先頭に付ける（詳細は mfm-zip.ts）
                        if (node.type === "fn" && node.props.name === "zip") {
                                node.type = "text";
                                node.props.text = zipText(mfm.toString(node.children));
                                node.children = undefined;
                        }
                        if (
                                node.type === "fn" &&
                                (node.props.name === "search" || node.props.name === "f")
                        ) {
				node.type = "search";
				node.props.query = mfm.toString(node.children).replaceAll("\n", " ");
				node.props.content = `${mfm
					.toString(node.children)
					.replaceAll("\n", " ")} [Search]`;
			}
			if (
				node.type === "fn" &&
				node.props.name === "x1"
			) {
				node.props.name = "scale"
			}
			convertTimeNode(node);
		});

		text = mfm.toString(nodes);

		if (text === _text) {
			break;
		} else {
			_text = text;
		}
	}

        return text;
}

function sortByCharCode(text: string): string {
        const nodes = mfm.parse(text);
        const chars: string[] = [];
  
        // Collect sortable characters while preserving whitespace positions
        mfm.inspect(nodes, node => {
                if (node.type === "text" && node.props.text) {
                        for (const ch of [...node.props.text]) {
                                if (!(/[\s]|\u3000/.test(ch))) {
                                        chars.push(ch);
                                }
                        }
                }
        });

        chars.sort();

        // Reassign characters back to each text node, skipping whitespace
        let index = 0;
        mfm.inspect(nodes, node => {
                if (node.type === "text" && node.props.text) {
                        const arr = [...node.props.text];
                        for (let i = 0; i < arr.length; i++) {
                                if (!(/[\s]|\u3000/.test(arr[i]))) {
                                        arr[i] = chars[index++] ?? "";
                                }
                        }
                        node.props.text = arr.join("");
                }
        });

        return mfm.toString(nodes);
}

function uniqueText(text: string, soft = false): string {
        const nodes = mfm.parse(text);
        const seen = new Set<string>();
        let lastChar: string | null = null;

        mfm.inspect(nodes, (node) => {
                if (node.type === "text" && node.props.text) {
                        const filtered: string[] = [];

                        for (const ch of [...node.props.text]) {
                                if (/\s/.test(ch) || ch === "　") {
                                        filtered.push(ch);
                                        lastChar = ch;
                                        continue;
                                }

                                if (soft) {
                                        if (lastChar === ch) continue;

                                        filtered.push(ch);
                                        lastChar = ch;
                                        continue;
                                }

                                if (seen.has(ch)) continue;
                                seen.add(ch);
                                filtered.push(ch);
                                lastChar = ch;
                        }

                        node.props.text = filtered.join("");
                }
        });

        return mfm.toString(nodes);
}
