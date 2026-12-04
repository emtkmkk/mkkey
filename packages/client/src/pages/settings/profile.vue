<template>
	<div class="_formRoot">
		<div v-if="saveButton == true">
			<MkButton primary @click="save">{{ i18n.ts.save }}</MkButton>
		</div>
		<br />
		<div
			class="llvierxe"
			:style="{
				backgroundImage: $i.bannerUrl ? `url(${$i.bannerUrl})` : null,
			}"
		>
                        <div class="avatar">
                                <MkAvatar
                                        class="avatar"
                                        :user="$i"
                                        :disable-link="true"
                                        @click="changeAvatar"
                                />
                                <div class="avatarActions">
                                        <MkButton data-setting-key="avatar"
                                                primary
                                                rounded
                                                class="avatarEdit"
                                                @click="changeAvatar"
                                                >{{ i18n.ts._profile.changeAvatar }}</MkButton
                                        >
                                </div>
                        </div>
                        <MkButton data-setting-key="banner"
                                primary
                                rounded
                                class="bannerEdit"
                                @click="changeBanner"
                                >{{ i18n.ts._profile.changeBanner }}</MkButton
                        >
                </div>

		<FormInput data-setting-key="name"
			v-model="profile.name"
			ref="nameareaEl"
			:max="30"
			manual-save
			misskey-auto-complete
			class="_formBlock"
		>
			<template #label>{{ i18n.ts._profile.name }}</template>
		</FormInput>

		<FormInput data-setting-key="fixedName"
			v-if="!$i?.fixedName"
			v-model="profile.fixedName"
			ref="nameareaEl"
			:disabled="$i?.fixedName"
			:max="30"
			manual-save
			class="_formBlock"
		>
			<template #label>{{ i18n.ts._profile.fixedName }}</template>
			<template #caption>{{
				i18n.ts._profile.fixedNameDescription
			}}</template>
		</FormInput>

		<FormTextarea data-setting-key="description"
			v-model="profile.description"
			ref="descriptionareaEl"
			:max="500"
			tall
			manual-save
			misskey-auto-complete
			class="_formBlock"
		>
			<template #label>{{ i18n.ts._profile.description }}</template>
			<template #caption>{{
				i18n.ts._profile.youCanIncludeHashtags
			}}</template>
		</FormTextarea>

		<FormInput data-setting-key="location" v-model="profile.location" manual-save class="_formBlock">
			<template #label>{{ i18n.ts.location }}</template>
			<template #prefix
				><i class="ph-map-pin ph-bold ph-lg"></i
			></template>
			<template #caption>{{
				i18n.ts._profile.locationDescription
			}}</template>
		</FormInput>

		<FormInput data-setting-key="birthday"
			v-model="profile.birthday"
			type="date"
			manual-save
			class="_formBlock"
		>
			<template #label>{{ i18n.ts.birthday }}</template>
			<template #prefix><i class="ph-cake ph-bold ph-lg"></i></template>
			<template #caption>{{ i18n.ts.hiddenYear }}</template>
		</FormInput>
		<MkButton
			@click="profile.birthday = '9999' + profile.birthday.slice(4)"
			class="_formBlock"
			>{{ i18n.ts.hiddenYearSwitch
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span></MkButton
		>

		<FormSwitch data-setting-key="pinnedAgeEnabled" v-model="pinnedAgeEnabled" class="_formBlock">
			{{ i18n.ts.pinnedAge }}
		</FormSwitch>
		<FormInput data-setting-key="pinnedAge"
			v-if="pinnedAgeEnabled"
			v-model="profile.pinnedAge"
			type="number"
			:min="6"
			:max="122"
			manual-save
			class="_formBlock"
		>
			<template #label>{{ i18n.ts.pinnedAgeLabel }}</template>
			<template #prefix><i class="ph-number-circle-one ph-bold ph-lg"></i></template>
			<template #caption>{{ i18n.ts.pinnedAgeDescription }}</template>
		</FormInput>

		<FormSelect data-setting-key="lang" v-model="profile.lang" class="_formBlock">
			<template #label>{{ i18n.ts.language }}</template>
			<option v-for="x in Object.keys(langmap)" :key="x" :value="x">
				{{ langmap[x].nativeName }}
			</option>
		</FormSelect>

		<FormSlot class="_formBlock">
			<FormFolder data-setting-key="fields">
				<template #icon
					><i class="ph-table ph-bold ph-lg"></i
				></template>
				<template #label>{{ i18n.ts._profile.metadataEdit }}</template>

				<div class="_formRoot">
					<FormSplit
						v-for="(record, i) in fields"
						:min-width="250"
						class="_formBlock"
					>
						<FormInput
							v-model="record.name"
							small
							misskey-auto-complete
						>
							<template #label
								>{{ i18n.ts._profile.metadataLabel }} #{{
									i + 1
								}}</template
							>
						</FormInput>
						<FormInput
							v-model="record.value"
							small
							misskey-auto-complete
						>
							<template #label
								>{{ i18n.ts._profile.metadataContent }} #{{
									i + 1
								}}</template
							>
						</FormInput>
					</FormSplit>
					<MkButton
						:disabled="fields.length >= 16"
						inline
						style="margin-right: 0.5rem"
						@click="addField"
						><i class="ph-plus ph-bold ph-lg"></i>
						{{ i18n.ts.add }}</MkButton
					>
					<MkButton inline primary @click="saveFields"
						><i class="ph-check ph-bold ph-lg"></i>
						{{ i18n.ts.save }}</MkButton
					>
				</div>
			</FormFolder>
			<template #caption>{{
				i18n.ts._profile.metadataDescription
			}}</template>
		</FormSlot>

		<FormInput data-setting-key="followedMessage" v-model="profile.followedMessage" :max="200" manualSave class="_formBlock">
			<template #label>{{ i18n.ts.followedMessage }}</template>
			<template #caption>
				<div>{{ i18n.ts.followedMessageDescription }}</div>
				<div>{{ i18n.ts.followedMessageDescriptionForLockedAccount }}</div>
			</template>
		</FormInput>

		<FormSwitch data-setting-key="isCat" v-model="profile.isCat" class="_formBlock"
			>{{ i18n.ts.flagAsCat
			}}<template #caption>{{
				i18n.ts.flagAsCatDescription
			}}</template></FormSwitch
		>
		<FormSwitch data-setting-key="speakAsCat"
			:disabled="!profile.isCat"
			v-model="profile.speakAsCat"
			class="_formBlock"
			>{{ i18n.ts.flagSpeakAsCat
			}}<template #caption>{{
				i18n.ts.flagSpeakAsCatDescription
			}}</template></FormSwitch
		>
		<FormSwitch data-setting-key="isBot" v-model="profile.isBot" class="_formBlock"
			>{{ i18n.ts.flagAsBot
			}}<template #caption>{{
				i18n.ts.flagAsBotDescription
			}}</template></FormSwitch
		>

		<FormSwitch data-setting-key="showDonateBadges" v-model="profile.showDonateBadges" class="_formBlock"
			>{{ i18n.ts.showDonateBadges
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span></FormSwitch
		>
		<FormInput data-setting-key="fixedName"
			v-if="$i?.fixedName"
			v-model="profile.fixedName"
			ref="nameareaEl"
			:disabled="$i?.fixedName"
			:max="30"
			manual-save
			class="_formBlock"
		>
			<template #label>{{ i18n.ts._profile.fixedName }}</template>
			<template #caption>{{
				i18n.ts._profile.fixedNameDescription
			}}</template>
		</FormInput>
		<div v-if="saveButton == true">
			<MkButton primary @click="save">{{ i18n.ts.save }}</MkButton>
		</div>

                <div class="profileActions">
                        <MkButton
                                class="avatarGenerator"
                                @click="openIconGenerator"
                                >{{ i18n.ts._profile.openIconGenerator }}</MkButton
                        >
                        <MkButton @click="profileCard">{{ i18n.ts._profileCardGen.title }}</MkButton>
                </div>
        </div>
</template>

<script lang="ts" setup>
import { reactive, watch, onMounted, defineAsyncComponent } from "vue";
import MkButton from "@/components/MkButton.vue";
import FormInput from "@/components/form/input.vue";
import FormTextarea from "@/components/form/textarea.vue";
import FormSwitch from "@/components/form/switch.vue";
import FormSelect from "@/components/form/select.vue";
import FormSplit from "@/components/form/split.vue";
import FormFolder from "@/components/form/folder.vue";
import FormSlot from "@/components/form/slot.vue";
import { Autocomplete } from "@/scripts/autocomplete";
import { selectFile } from "@/scripts/select-file";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { $i } from "@/account";
import { langmap } from "@/scripts/langmap";
import { definePageMetadata } from "@/scripts/page-metadata";
import { defaultStore } from "@/store";
import { useRouter } from "@/router";

const descriptionareaEl = $ref(null);
const nameareaEl = $ref(null);

const profile = reactive({
	name: $i?.name,
	fixedName: $i?.fixedName,
	description: $i?.description,
	followedMessage: $i?.followedMessage,
	location: $i?.location,
	birthday: $i?.birthday,
	pinnedAge: ($i?.pinnedAge ?? null) as number | null,
	lang: $i?.lang,
	isBot: $i?.isBot,
	isCat: $i?.isCat,
	speakAsCat: $i?.speakAsCat,
	showDonateBadges: $i?.showDonateBadges,
});

/** 年齢固定トグルの内部フラグ。true/false は送信ロジックにのみ使い、入力値は profile.pinnedAge に保持する。 */
let pinnedAgeFlag = $ref($i?.pinnedAge != null);

/**
 * 年齢固定トグル。
 *
 * - OFF:
 *   - pinnedAgeFlag だけ false にし、profile.pinnedAge 自体は消さない（入力欄の値は残る）
 * - ON:
 *   - すでに profile.pinnedAge に値があれば何もしない（2回目以降の ON も含む）
 *   - profile.pinnedAge が null のときだけ、名前・自己紹介から既存ロジックで年齢候補を推定して
 *     デフォルト値としてセット（推定できなければ null のまま）
 *   - この時点では API 送信は行わない
 */
const pinnedAgeEnabled = $computed({
	get: () => pinnedAgeFlag,
	set: (v: boolean) => {
		if (v === pinnedAgeFlag) return;
		if (!v) {
			// OFF: 値は残しつつ、フラグを落としてから即 save() で null を送信する
			pinnedAgeFlag = false;
			save();
			return;
		}
		// ON: 既に値がある場合はそのまま（再判定しない）
		if (profile.pinnedAge != null) {
			pinnedAgeFlag = true;
			return;
		}
		// 初回 ON かつ pinnedAge が null のときだけ、名前・自己紹介から年齢を推定
		const name = profile.name ?? "";
		const description = profile.description ?? "";
		const cancelRe = /(\d{1,2})(yo|歳|sai)([以未])/;
		const extractRe = /(\d{1,2})(yo|歳|sai)([^以未]|$)/;
		if (cancelRe.test(name) || cancelRe.test(description)) {
			pinnedAgeFlag = true;
			return;
		}
		if (!extractRe.test(name) && !extractRe.test(description)) {
			pinnedAgeFlag = true;
			return;
		}
		const fromName = extractRe.exec(name)?.[1];
		const fromDesc = extractRe.exec(description)?.[1];
		const dyear = fromName ?? fromDesc;
		if (dyear != null) {
			const age = parseInt(dyear, 10);
			if (!Number.isNaN(age) && age >= 6 && age <= 122) {
				profile.pinnedAge = age;
			}
		}
		pinnedAgeFlag = true;
	},
});

const props = withDefaults(
	defineProps<{
		saveButton?: boolean;
	}>(),
	{}
);

let saveButton = $ref(props.saveButton ?? false);

const showMkkeySettingTips = $computed(
        defaultStore.makeGetterSetter("showMkkeySettingTips")
);

const router = useRouter();

onMounted(() => {
	// フォントをインポート
  let style = document.getElementById("card-custom-font");
  if (!style) {
    style = document.createElement("style");
    style.id = "card-custom-font";
    document.head.appendChild(style);
		style.innerHTML = `
			@import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@100;300;400;500;700;800;900&display=swap');
		`;
	}
	new Autocomplete(nameareaEl, $$(profile.name));
	new Autocomplete(descriptionareaEl, $$(profile.description));
});

watch(
	() => profile,
	() => {
		save();
	},
	{
		deep: true,
	}
);

const fields = reactive(
	$i.fields.map((field) => ({ name: field.name, value: field.value }))
);

function addField() {
	fields.push({
		name: "",
		value: "",
	});
}

while (fields.length < 4) {
	addField();
}

function saveFields() {
	os.apiWithDialog("i/update", {
		fields: fields.filter(
			(field) => field.name !== "" && field.value !== ""
		),
	});
}

function save() {
	// pinnedAge の送信ルール:
	// - トグル OFF (pinnedAgeEnabled === false): 常に null を送信（固定解除）
	// - トグル ON かつ 6〜122 の数値が入っている: その値を送信
	// - トグル ON だが未入力/範囲外: 送信しない（サーバ側の値を維持）
	const isEnabled = pinnedAgeEnabled;
	let pinnedAgeToSend: number | null | undefined;

	if (!isEnabled) {
		pinnedAgeToSend = null;
	} else {
		const raw = profile.pinnedAge as unknown;

		// 空欄（null / 空文字）は null として送信
		if (raw == null || raw === "") {
			pinnedAgeToSend = null;
		} else {
			const n = typeof raw === "number" ? raw : Number(raw);
			if (!Number.isNaN(n)) {
				// 数値として解釈できるものはそのまま送信（範囲チェックはバックエンド側）
				pinnedAgeToSend = n;
			} else {
				// 数値にできない場合はサーバの値を変更しない
				pinnedAgeToSend = undefined;
			}
		}
	}

	const payload: Record<string, unknown> = {
		name: profile.name || null,
		fixedName: profile.fixedName || null,
		description: profile.description || null,
		followedMessage: profile.followedMessage || null,
		location: profile.location || null,
		birthday: profile.birthday || null,
		lang: profile.lang || null,
		isBot: !!profile.isBot,
		hideOnlineStatus: !!profile.isBot,
		isCat: !!profile.isCat,
		speakAsCat: !!profile.speakAsCat,
		showDonateBadges: !!profile.showDonateBadges,
	};

	if (pinnedAgeToSend !== undefined) {
		(payload as any).pinnedAge = pinnedAgeToSend;
	}

	os.apiWithDialog("i/update", payload);
}

function changeAvatar(ev) {
        selectFile(
                ev.currentTarget ?? ev.target,
                i18n.ts.avatar,
                undefined,
                undefined,
                "avatar"
        ).then(async (file) => {
                let originalOrCropped = file;

		const { canceled } = await os.yesno({
			type: "question",
			text: i18n.t("cropImageAsk"),
		});

		if (!canceled) {
			originalOrCropped = await os.cropImage(file, {
				aspectRatio: 1,
				to: "avatar",
			});
		}

		const i = await os.apiWithDialog("i/update", {
			avatarId: originalOrCropped.id,
		});
		$i.avatarId = i.avatarId;
		$i.avatarUrl = i.avatarUrl;
	});
}

function openIconGenerator() {
        router.push("/settings/profile/icon-generator");
}

function changeBanner(ev) {
	selectFile(
		ev.currentTarget ?? ev.target,
		i18n.ts.banner,
		undefined,
		undefined,
		"banner"
	).then(async (file) => {
		let originalOrCropped = file;

		const { canceled } = await os.yesno({
			type: "question",
			text: i18n.t("cropImageAsk"),
		});

		if (!canceled) {
			originalOrCropped = await os.cropImage(file, {
				aspectRatio: 2,
				to: "banner",
			});
		}

		const i = await os.apiWithDialog("i/update", {
			bannerId: originalOrCropped.id,
		});
		$i.bannerId = i.bannerId;
		$i.bannerUrl = i.bannerUrl;
	});
}

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

function profileCard() {
	if ($i) {
		const { dispose } = os.popup(defineAsyncComponent(() => import('@/components/MkProfileCard.vue')), {}, {
			closed: () => {
				dispose();
			},
		});
	}
}

definePageMetadata({
	title: i18n.ts.profile,
	icon: "ph-user ph-bold ph-lg",
});
</script>

<style lang="scss" scoped>
.llvierxe {
	position: relative;
	background-size: cover;
	background-position: center;
	border: solid 0.0625rem var(--divider);
	border-radius: 0.625rem;
	overflow: clip;

        > .avatar {
                display: inline-block;
                text-align: center;
                padding: 1rem;

                > .avatar {
                        display: inline-block;
                        width: 4.5rem;
                        height: 4.5rem;
                        margin: 0 auto 1rem auto;
                }

                > .avatarActions {
                        display: flex;
                        flex-direction: column;
                        gap: 0.5rem;
                        align-items: stretch;
                }
        }

	> .bannerEdit {
		position: absolute;
		top: 1rem;
		right: 1rem;
	}
}

.profileActions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        margin-top: 1rem;
}
</style>
