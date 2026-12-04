/**
 * @packageDocumentation
 *
 * 表示中ノートをストリーム更新へ追従させ、リアクション件数を安全に更新する。
 *
 * @remarks
 * 絵文字情報は通信ごとに別オブジェクトになるため、参照ではなく名前で照合する。
 * ノートの emojis は配列形式と Map 形式（名前→URL）のどちらでも届くので、追記するときは配列形式にそろえてから足す
 * （{@link toAttachedEmojiList}）。届いたオブジェクトは書き換えず、新しい配列に差し替える。
 * @see {@link useNoteCapture}
 * @internal
 */
import { onUnmounted, Ref } from "vue";
import * as misskey from "calckey-js";
import { stream } from "@/stream";
import { $i } from "@/account";
import * as os from "@/os";
import { toAttachedEmojiList } from "@/scripts/attached-emojis";

/**
 * ノートの購読を開始し、コンポーネント破棄時に解除する。
 * @remarks 非表示中も件数を追従させるが、同じ絵文字情報を蓄積しない。
 * @param props - 更新対象のノートと表示・削除状態
 * @returns なし
 * @internal
 */
export function useNoteCapture(props: {
	rootEl: Ref<HTMLElement>;
	note: Ref<misskey.entities.Note>;
	isDeletedRef: Ref<boolean>;
}) {
	const note = props.note;
	const connection = $i ? stream : null;

	async function onStreamNoteUpdated(noteData): Promise<void> {
		const { type, id, body } = noteData;

		if (id !== note.value.id) return;

		switch (type) {
			case "reacted": {
				if (body.targetUserId && !body.targetUserId?.includes($i.id)) return;
				const reaction = body.reaction;

				if (body.emoji) {
					// Map 形式で届いたノートでも、ここから先は配列形式で持つ
					const emojis = toAttachedEmojiList(note.value.emojis);
					const index = emojis.findIndex((emoji) => emoji.name === body.emoji.name);
					if (index === -1) {
						note.value.emojis = [...emojis, body.emoji];
					} else if (Object.keys(body.emoji).some(
						(key) => (emojis[index] as Record<string, unknown>)[key] !== body.emoji[key],
					)) {
						// URL等が変わった場合だけ更新し、通知に無い閲覧制限フラグ等は保持する。
						const updated = [...emojis];
						updated[index] = { ...emojis[index], ...body.emoji };
						note.value.emojis = updated;
					}
				}

				// TODO: reactionsプロパティがない場合ってあったっけ？ なければ || {} は消せる
				const currentCount = note.value.reactions?.[reaction] || 0;

				note.value.reactions[reaction] = currentCount + 1;

				if ($i && body.userId === $i.id) {
					note.value.myReaction = reaction;
					note.value.myReactions = [
						...(note.value.myReactions || []),
						reaction,
					];
					note.value.myReactionsCnt += 1;
				}
				break;
			}

			case "unreacted": {
				if (body.targetUserId && !body.targetUserId?.includes($i.id)) return;

				const reaction = body.reaction;

				// TODO: reactionsプロパティがない場合ってあったっけ？ なければ || {} は消せる
				const currentCount = note.value.reactions?.[reaction] || 0;

				const nextCount = currentCount - 1;
				if (nextCount <= 0) {
					const { [reaction]: _removed, ...remainingReactions } =
						note.value.reactions;
					note.value.reactions = remainingReactions;
				} else {
					note.value.reactions[reaction] = nextCount;
				}

				if ($i && body.userId === $i.id) {
					note.value.myReaction = undefined;
					note.value.myReactions = note.value.myReactions.filter(
						(x) => x !== reaction,
					);
					note.value.myReactionsCnt -= 1;
				}
				break;
			}

			case "pollVoted": {
				const choice = body.choice;

				if (note.value.poll) {
					const choices = [...note.value.poll.choices];
					choices[choice] = {
						...choices[choice],
						votes: choices[choice].votes + 1,
						...($i && body.userId === $i.id
							? {
									isVoted: true,
							  }
							: {}),
					};
					note.value.poll.choices = choices;
				}

				break;
			}

			case "deleted": {
				if (body.physical) {
					props.isDeletedRef.value = true;
				} else {
					note.value.deletedAt = body.deletedAt ?? new Date();
					note.value.text = note.value.renoteId ? "QT" : "";
					note.value.cw = "";
					note.value.fileIds = {};
					note.value.attachedFileTypes = {};
					note.value.mentions = {};
					note.value.mentionedRemoteUsers = [];
					note.value.emojis = [];
					note.value.tags = [];
					note.value.hasPoll = false;
				}
				break;
			}

			case "updated": {
				const editedNote = await os.api("notes/show", {
					noteId: id,
				});

				const keys = new Set<string>();
				Object.keys(editedNote)
					.concat(Object.keys(note.value))
					.forEach((key) => keys.add(key));
				keys.forEach((key) => {
					note.value[key] = editedNote[key];
				});
				break;
			}
		}
	}

	function capture(withHandler = false): void {
		if (connection) {
			// TODO: このノートがストリーミング経由で流れてきた場合のみ sr する
			connection.send(document.body.contains(props.rootEl.value) ? "sr" : "s", {
				id: note.value.id,
			});
			if (withHandler) connection.on("noteUpdated", onStreamNoteUpdated);
		}
	}

	function decapture(withHandler = false): void {
		if (connection) {
			connection.send("un", {
				id: note.value.id,
			});
			if (withHandler) connection.off("noteUpdated", onStreamNoteUpdated);
		}
	}

	function onStreamConnected() {
		capture(false);
	}

	capture(true);
	if (connection) {
		connection.on("_connected_", onStreamConnected);
	}

	onUnmounted(() => {
		decapture(true);
		if (connection) {
			connection.off("_connected_", onStreamConnected);
		}
	});
}
