/**
 * @packageDocumentation
 *
 * 招待コード（招待 URL）を発行する API（`admin/invite`）。
 *
 * @remarks
 * - 名前は admin だが、条件を満たした一般ユーザーも使える（ヘルプメニューの「招待」）。
 *   条件：登録からの経過時間と投稿数、`canInvite`、サイレンスでないこと。1 日以内にログインした管理者がいること。
 * - 発行したコードは 24 時間有効で、その間は何度でも使える（services/registration-ticket）。
 * - 応答の `url` は招待 URL。開くと、そのコードが入った登録画面になる。
 *
 * @internal
 */
import rndstr from "rndstr";
import { ApiError } from "../../error.js";
import define from "../../define.js";
import { RegistrationTickets, Users } from "@/models/index.js";
import { genId } from "@/misc/gen-id.js";
import { MoreThan } from "typeorm";
import { USER_HALFSLEEP_THRESHOLD } from "@/const.js";
import { invitationUrl } from "@/services/registration-ticket.js";

export const meta = {
	tags: ["admin"],

	requireCredential: true,
	kind: "write:admin:invite-codes",
	requireModerator: false,

	res: {
		type: "object",
		optional: false,
		nullable: false,
		properties: {
			code: {
				type: "string",
				optional: false,
				nullable: false,
				example: "2ERUA5VR",
				maxLength: 8,
				minLength: 8,
			},
			url: {
				type: "string",
				optional: false,
				nullable: false,
			},
		},
	},
	errors: {
		noActiveAdmin: {
			message:
				"1日以内にログインした管理人が存在しない為、現在招待コードを発行できません。",
			code: "NO_ACTIVE_ADMIN",
			id: "0d61e772-53b0-df53-de45-d294e76ab40b",
		},
	},
} as const;

export const paramDef = {
	type: "object",
	properties: {},
	required: [],
} as const;

export default define(meta, paramDef, async (ps, me) => {
	const admin = await Users.countBy({
		isAdmin: true,
		lastActiveDate: MoreThan(new Date(Date.now() - USER_HALFSLEEP_THRESHOLD)),
	});

	if (!admin) {
		throw new ApiError(meta.errors.noActiveAdmin);
	}

	// 招待可能条件
	// 登録から(7日-((投稿数-20)*1.5時間))経過
	// ただし1日未満にはならない
	// 投稿数が20以上

	// 36投稿 : 6日  52投稿 : 5日  68投稿 : 4日
	// 84投稿 : 3日 100投稿 : 2日 116投稿 : 1日

	const eTime = Date.now() - new Date(me.createdAt).valueOf();
	const inviteBorder =
		eTime > 7 * 24 * 60 * 60 * 1000
			? 7 * 24 * 60 * 60 * 1000
			: Math.max(
					7 * 24 * 60 * 60 * 1000 - me.notesCount * 90 * 60 * 1000,
					24 * 60 * 60 * 1000,
			  );
	const canInvite = eTime > inviteBorder && me.notesCount >= 20 && me.canInvite;

	if (me.isSilenced || !canInvite) {
		throw new ApiError();
	}

	const code = rndstr({
		length: 8,
		chars: "2-9A-HJ-NP-Z", // [0-9A-Z] w/o [01IO] (32 patterns)
	});

	await RegistrationTickets.insert({
		id: genId(),
		createdAt: new Date(),
		code,
		inviteUserId: me.id,
	});

	// url は招待 URL（D20: ユーザーが作る招待も URL で渡す）。code は他のクライアントのために残す
	return {
		code,
		url: invitationUrl(code),
	};
});
