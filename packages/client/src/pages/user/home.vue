<template>
	<MkSpacer :content-max="narrow ? 800 : 1100">
		<div
			ref="rootEl"
			v-size="{ max: [500] }"
			class="ftskorzw"
			:class="{ wide: !narrow }"
		>
			<div class="main">
				<!-- TODO -->
				<!-- <div class="punished" v-if="user.isSuspended"><i class="ph-warning ph-bold ph-lg" style="margin-right: 0.5rem;"></i> {{ i18n.ts.userSuspended }}</div> -->
				<!-- <div class="punished" v-if="user.isSilenced"><i class="ph-warning ph-bold ph-lg" style="margin-right: 0.5rem;"></i> {{ i18n.ts.userSilenced }}</div> -->

				<div class="profile">
					<MkMoved
						v-if="user.movedToUri"
						:host="user.movedToUri.host"
						:acct="user.movedToUri.username"
					/>
					<MkRemoteCaution
						v-if="user.host != null"
						:href="user.url"
						class="warn"
					/>

					<div :key="user.id" class="_block main">
						<div class="banner-container" :style="style">
							<div
								ref="bannerEl"
								class="banner"
								:style="style"
							></div>
							<div class="fade"></div>
							<div class="title">
								<div class="nameCollumn">
									<MkUserName
										class="name"
										:user="user"
										:nowrap="false"
										:original="true"
									/>
								</div>
								<div class="bottom">
									<span class="username"
										><MkAcct :user="user" :detail="true"
									/></span>
									<span
										v-for="badge in mkBadge"
										:key="'badge-' + badge.key"
										class="badge"
										:title="badge.name"
										v-tooltip="badge.name"
										style="cursor: pointer"
										@click="showBadges"
										><MkEmoji
											class="emoji"
											:emoji="badge.emoji"
											style="
												height: 1.3em;
												pointer-events: none;
											"
										></MkEmoji
									></span>
									<span
										v-if="user.isAdmin"
										:title="i18n.ts.admin"
										style="color: var(--badge); cursor: pointer"
										@click="showBadges"
										><i class="ph-wrench ph-fill ph-lg"></i
									></span>
									<span
										v-if="!user.isAdmin && user.isModerator"
										:title="i18n.ts.moderator"
										style="color: var(--badge); cursor: pointer"
										@click="showBadges"
										><i class="ph-wrench ph-bold"></i
									></span>
									<span
										v-if="user.isSilenced"
										:title="i18n.ts.isSilenced"
										style="color: var(--warn)"
										><i class="ph-speaker-x ph-bold ph-lg"></i
									></span>
									<span
										v-if="user.isModerationWarning"
										:title="i18n.ts.userBadgeModerationWarning"
										style="color: var(--warn)"
										><i class="ph-warning ph-bold ph-lg"></i
									></span>
									<span
										v-if="user.isUsagePaused"
										:title="i18n.ts.userBadgeUsagePaused"
										style="color: var(--accent)"
										><i class="ph-pause ph-bold ph-lg"></i
									></span>
									<span
										v-if="user.isLocked"
										:title="i18n.ts.isLocked"
										><i class="ph-lock ph-bold ph-lg"></i
									></span>
									<span
										v-if="user.isBot"
										:title="i18n.ts.isBot"
										><i class="ph-robot ph-bold ph-lg"></i
									></span>
								</div>
							</div>
						</div>
						<MkAvatar
							class="avatar"
							:user="user"
							:disable-preview="true"
							:show-indicator="true"
							:click-to-jump-avatar-image="true"
						/>
						<div class="title">
							<div class="nameCollumn">
								<MkUserName
									class="name"
									:user="user"
									:nowrap="false"
									:original="true"
								/>
							</div>
							<div class="bottom">
								<span class="username"
									><MkAcct :user="user" :detail="true"
								/></span>
								<span
									v-for="badge in mkBadge"
									:key="'badge-' + badge.key"
									class="badge"
									:title="badge.name"
									v-tooltip="badge.name"
									style="cursor: pointer"
									@click="showBadges"
									><MkEmoji
										class="emoji"
										:emoji="badge.emoji"
										style="
											height: 1.3em;
											pointer-events: none;
										"
									></MkEmoji
								></span>
								<span
									v-if="user.isAdmin"
									:title="i18n.ts.admin"
									style="color: var(--badge); cursor: pointer"
									@click="showBadges"
									><i class="ph-wrench ph-fill ph-lg"></i
								></span>
								<span
									v-if="!user.isAdmin && user.isModerator"
									:title="i18n.ts.moderator"
									style="color: var(--badge); cursor: pointer"
									@click="showBadges"
									><i class="ph-wrench ph-bold"></i
								></span>
								<span
										v-if="user.isSilenced"
										:title="i18n.ts.isSilenced"
										style="color: var(--warn)"
										><i class="ph-speaker-x ph-bold ph-lg"></i
									></span>
								<span
										v-if="user.isModerationWarning"
										:title="i18n.ts.userBadgeModerationWarning"
										style="color: var(--warn)"
										><i class="ph-warning ph-bold ph-lg"></i
									></span>
								<span
										v-if="user.isUsagePaused"
										:title="i18n.ts.userBadgeUsagePaused"
										style="color: var(--accent)"
										><i class="ph-pause ph-bold ph-lg"></i
									></span>
								<span
									v-if="user.isLocked"
									:title="i18n.ts.isLocked"
									><i class="ph-lock ph-bold ph-lg"></i
								></span>
								<span v-if="user.isBot" :title="i18n.ts.isBot"
									><i class="ph-robot ph-bold ph-lg"></i
								></span>
							</div>
						</div>
						<div class="follow-container">
							<div v-if="relation" class="relation">
								<span
									class="chip"
									:class="{
										full: !narrow,
										mutual: relation.mutual,
									}"
									v-tooltip="relation.text"
								>
									<i
										:class="relation.icon"
										:style="
											relation.flip
												? { transform: 'scaleX(-1)' }
												: undefined
										"
									></i>
									<span v-if="!narrow" class="label">{{
										relation.text
									}}</span>
								</span>
							</div>
							<div class="actions">
								<MkFollowButton
									v-if="
										$i == null ||
										($i != null && $i.id != user.id)
									"
									:user="user"
									:inline="true"
									:transparent="false"
									:full="!narrow"
									class="koudoku"
								/>
								<button class="menu _button" @click="menu">
									<i
										class="ph-dots-three-outline ph-bold ph-lg"
									></i>
								</button>
								<!-- <MkFollowButton v-else-if="$i == null" :user="user" :remote="true" :inline="true" :transparent="false" :full="true" class="koudoku"/> -->
							</div>
						</div>
						<div class="description">
							<div class="role">
								<span class="state">
									<span v-if="user.isAdmin" class="admin">{{
										i18n.ts.admin
									}}</span>
									<span
										v-if="!user.isAdmin && user.isModerator"
										class="moderator"
										>{{ i18n.ts.moderator }}</span
									>
								</span>
							</div>
							<Mfm
								v-if="user.description"
								:text="user.description"
								:is-note="false"
								:author="user"
								:i="$i"
								:custom-emojis="user.emojis"
								user-page
							/>
							<p v-else class="empty">
								{{ i18n.ts.noAccountDescription }}
							</p>
						</div>
						<div
							v-if="
								$i ||
								user.location ||
								birthday ||
								user.host == null
							"
							class="fields system"
						>
							<dl v-if="user.location" class="field">
								<dt class="name">
									<i
										class="ph-map-pin ph-bold ph-lg ph-fw ph-lg"
									></i>
									{{ i18n.ts.location }}
								</dt>
								<dd class="value">
									{{ user.location }}{{ timeForThem }}
								</dd>
							</dl>
							<dl v-if="birthday" class="field">
								<dt class="name">
									<i
										class="ph-cake ph-bold ph-lg ph-fw ph-lg"
									></i>
									{{ i18n.ts.birthday }}
								</dt>
								<dd class="value">
									{{
										(birthday.substring(0, 4) == "0000" ||
										birthday.substring(0, 4) == "9999" ||
										birthday.substring(0, 4) == "4000"
											? birthday
													.replaceAll("-0", "-")
													.replace("-", "/")
													.replace("-", "/")
													.substring(5)
											: birthday
													.replaceAll("-0", "-")
													.replace("-", "/")
													.replace("-", "/")) +
										(!props.user.birthday ? "?" : "")
									}}
									{{
										nextBirthday === 0
											? `(${i18n.ts.birthdayToday})`
											: birthday.substring(0, 4) !=
													"0000" &&
											  birthday.substring(0, 4) !=
													"9999" &&
											  birthday.substring(0, 4) !=
													"4000" &&
											  age >= 6 &&
											  age <= 122 &&
											  nextBirthday > 9
											? `(${i18n.t("yearsOld", {
													age: age,
											  })})`
											: `(${i18n.t("nextBirthday", {
													nextBirthday: nextBirthday,
											  })})`
									}}
								</dd>
							</dl>
							<dl v-if="user.host == null" class="field">
								<dt class="name">
									<i
										class="ph-calendar-blank ph-bold ph-lg ph-fw ph-lg"
									></i>
									{{ i18n.ts.registeredDate }}
								</dt>
								<dd class="value">
									<MkTime
										:time="user.createdAt"
										mode="detail-dateOnly"
									/>
								</dd>
							</dl>
							<dl
								v-if="$i || (user.host == null && !user.isBot)"
								class="field"
							>
								<dt class="name">
									<i
										class="ph-lightning ph-bold ph-lg ph-fw ph-lg"
									></i>
									{{ i18n.ts.power }}
								</dt>
								<dd class="value">
									<Mfm
										v-if="stats.powerRank?.startsWith('⭐')"
										:text="
											'$[rainbow.speed=2s ⭐]' +
											stats.powerRank.slice(1) +
											' '
										"
										:is-note="false"
										:author="user"
										:i="$i"
									/>
									<template v-else>
										{{
											stats.powerRank
												? `${stats.powerRank} `
												: ""
										}}
									</template>
									<MkNumber :value="stats.power ?? '計算中・・・'" />
								</dd>
							</dl>
						</div>
						<div v-if="user.fields.length > 0" class="fields">
							<dl
								v-for="(field, i) in user.fields"
								:key="i"
								class="field"
							>
								<dt class="name">
									<Mfm
										:text="field.name"
										:plain="false"
										:is-note="false"
										:custom-emojis="user.emojis"
										:colored="false"
									/>
								</dt>
								<dd class="value">
                                                                <Mfm
                                                                                :text="
                                                                                        field.value.includes('skeb')
                                                                                                ? field.value
                                                                                                : field.value.replace(
                                                                                                                /^https?:\/\/([\w.-]+?)\/@([\w]+)$/,
                                                                                                                '@$2@$1'
                                                                                                  )
                                                                                "
                                                                                :author="user"
                                                                                :i="$i"
                                                                                :is-note="false"
                                                                                :custom-emojis="user.emojis"
                                                                                :colored="false"
                                                                                user-page
                                                                                rel-me
                                                                        />
                                                                        <i
                                                                                v-if="user.verifiedLinks?.includes(field.value)"
                                                                                v-tooltip="i18n.ts.verifiedLink"
                                                                                class="verifiedLink ph-check-circle ph-bold"
                                                                        ></i>
                                                                </dd>
                                                        </dl>
                                                </div>
						<div class="status">
							<MkA
								v-click-anime
								:to="userPage(user)"
								:class="{ active: page === 'index' }"
							>
								<b>{{ number(user.notesCount) }}</b>
								<span>{{ i18n.ts.notes }}</span>
							</MkA>
							<MkA
								v-click-anime
								:to="userPage(user, 'following')"
								:class="{ active: page === 'following' }"
							>
								<b>{{ number(user.followingCount) }}</b>
								<span>{{ i18n.ts.following }}</span>
							</MkA>
							<MkA
								v-click-anime
								:to="userPage(user, 'followers')"
								:class="{ active: page === 'followers' }"
							>
								<b>{{ number(user.followersCount) }}</b>
								<span>{{ i18n.ts.followers }}</span>
							</MkA>
						</div>
					</div>
				</div>

				<div class="contents">
					<template v-if="narrow">
						<XPhotos
							v-if="!defaultStore.state.enableDataSaverMode && !contentsHidden"
							:key="user.id"
							:user="user"
						/>
						<XActivity
							v-if="
								!contentsHidden && !$store.state.hiddenActivityChart &&
								((!user.host &&
									Date.now() -
										new Date(user.createdAt).valueOf() >
										30 * 24 * 60 * 60 * 1000) ||
									stats?.elapsedDays)
							"
							:key="user.id"
							:user="user"
							:limit="
								stats.elapsedDays && stats.elapsedDays < 30
									? Math.ceil(stats.elapsedDays)
									: 30
							"
							:suffix="
								stats?.averagePostCount
									? `( ${stats.averagePostCount.toFixed(
											1
									  )} /日 )`
									: ''
							"
							style="margin-top: var(--margin)"
						/>
					</template>
					<div
						v-if="user.pinnedNotes.length > 0 && narrow"
						class="_gap"
					>
						<template
							v-if="
								!isShortPin ||
								pinFull
							"
						>
							<div class="notes">
								<XNote
									v-for="note in user.pinnedNotes"
									:key="note.id"
									class="note _block"
									:note="note"
									:pinned="true"
								/>
							</div>
							<MkButton
								style="
									text-align: center;
									margin: auto;
									margin-top: calc(var(--margin) / 2);
								"
								v-if="user.pinnedNotes.length > 2"
								@click="pinFull = true; shortPinUsers = {...shortPinUsers, [user.id]: !(shortPinUsers?.[user.id] ?? isShortPin)}"
								>{{
									(shortPinUsers?.[user.id] ?? isShortPin) ?
									i18n.ts.nextShowPinFull :
									i18n.ts.nextShowPinShort
								}}</MkButton
							>
						</template>
						<template v-else>
							<div class="notes">
								<XNote
									v-for="note in visiblePinnedNotes"
									:key="note.id"
									class="note _block"
									:note="note"
									:pinned="true"
								/>
							</div>
							<MkButton
								style="
									text-align: center;
									margin: auto;
									margin-top: calc(var(--margin) / 2);
								"
								v-if="user.pinnedNotes.length > 2 && !pinFull"
								@click="pinFull = true"
								>{{
									i18n.t("moreShowPin", {
										count: user.pinnedNotes.length - 2,
									})
								}}</MkButton
							>
						</template>
					</div>
					<MkInfo
						v-if="
							user.pinnedNotes.length === 0 &&
							$i &&
							$i.id === user.id
						"
						style="margin: 0.75rem 0"
						>{{ i18n.ts.userPagePinTip }}</MkInfo
					>
				</div>
				<div>
					<XSigninRequired v-if="contentsHidden" />
					<XUserTimeline v-else :user="user" />
				</div>
			</div>
			<div v-if="!narrow" class="sub">
				<XPhotos
					v-if="!defaultStore.state.enableDataSaverMode && !contentsHidden"
					:key="user.id"
					:user="user"
				/>
				<XActivity
					v-if="
						!contentsHidden && !$store.state.hiddenActivityChart && stats?.elapsedDays
					"
					:key="user.id"
					:user="user"
					:limit="
						stats.elapsedDays < 30
							? Math.ceil(stats.elapsedDays)
							: 30
					"
					style="margin-top: var(--margin)"
				/>
				<div v-if="user.pinnedNotes.length > 0" class="_gap">
					<div class="notes">
						<XNote
							v-for="note in user.pinnedNotes"
							:key="note.id"
							class="note _block"
							:note="note"
							:pinned="true"
						/>
					</div>
				</div>
			</div>
		</div>
	</MkSpacer>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 * ユーザープロフィールとバナーの追従表示を担当する。
 * @remarks 描画予約は初回分も保持し、破棄後のコールバックがループを再開しないようにする。
 * @see {@link parallaxLoop}
 * @internal
 */
import { defineAsyncComponent, onMounted, onUnmounted, ref } from "vue";
import calcAge from "s-age";
import cityTimezones from "city-timezones";
import XUserTimeline from "./index.timeline.vue";
import XSigninRequired from "./signin-required.vue";
import { isContentsHiddenFromGuest } from "@/scripts/signin-required";
import type * as misskey from "calckey-js";
import XNote from "@/components/MkNote.vue";
import MkButton from "@/components/MkButton.vue";
import MkFollowButton from "@/components/MkFollowButton.vue";
import MkRemoteCaution from "@/components/MkRemoteCaution.vue";
import MkInfo from "@/components/MkInfo.vue";
import MkMoved from "@/components/MkMoved.vue";
import { getScrollPosition } from "@/scripts/scroll";
import { getUserMenu } from "@/scripts/get-user-menu";
import number from "@/filters/number";
import MkNumber from "@/components/MkNumber.vue";
import { userPage } from "@/filters/user";
import { defaultStore } from "@/store";
import * as os from "@/os";
import { useRouter } from "@/router";
import { i18n } from "@/i18n";
import { $i } from "@/account";
import { useRemoteImageWithProxy } from "@/scripts/use-remote-image-with-proxy";

const XPhotos = defineAsyncComponent(() => import("./index.photos.vue"));
const XActivity = defineAsyncComponent(() => import("./index.activity.vue"));
const MkBadgesDialog = defineAsyncComponent(
	() => import("@/components/MkBadgesDialog.vue")
);

const props = withDefaults(
	defineProps<{
		user: misskey.entities.UserDetailed;
	}>(),
	{}
);

const router = useRouter();

const stats = ref<any>({});

/** 未ログインの人に一覧を見せない設定のため、画像・投稿の一覧とアクティビティを出さないか（アクティビティは画面だけで隠し、API は止めていない） */
const contentsHidden = $computed(() => isContentsHiddenFromGuest(props.user));

const isShortPin = $computed(() => shortPinUsers?.[props.user.id] ?? ($i != null && ($i.id === props.user.id || props.user.isFollowing)))
const shortPinUsers = $computed(defaultStore.makeGetterSetter("shortPinUsers"));

let parallaxAnimationId = $ref<null | number>(null);
/** 既に配送待ちの描画コールバックも、破棄後は再予約させない。 @internal */
let parallaxDisposed = false;
let narrow = $ref<null | boolean>(null);
let rootEl = $ref<null | HTMLElement>(null);
let bannerEl = $ref<null | HTMLElement>(null);
const pinFull = $ref(false);
const mkBadge = props.user.badges || [];
const bannerImageUrl = useRemoteImageWithProxy(
        () => props.user.bannerUrl ?? null,
        () => props.user.host != null,
);
const visiblePinnedNotes = $computed(() => {
	return pinFull
		? props.user.pinnedNotes
		: props.user.pinnedNotes.slice(0, 2);
});

/** 閲覧者（自分）とプロフィール主の関係性。フォローボタンと左右対称の位置に表示する。 */
const relation = $computed(() => {
	if ($i == null || $i.id === props.user.id) return null;

	const followed = props.user.isFollowed === true;
	const following = props.user.isFollowing === true;

	// アイコンはノート（MkNoteHeader）の片思い表記に合わせる。
	// 相互は塗りハート、相手→自分のみは反転した片思いハート。
	if (followed && following) {
		return {
			text: i18n.ts.mutualFollow,
			icon: "ph-heart ph-bold",
			mutual: true,
			flip: false,
		};
	}
	if (followed) {
		return {
			text: i18n.ts.followsYou,
			icon: "ph-heart-half ph-bold",
			mutual: false,
			flip: true,
		};
	}
	return null;
});

/** 表示用の誕生日。ローカルでは pinnedAge を優先。リモートでは名前・自己紹介から年齢を判定する既存ロジックを使用。 */
const birthday = $computed(() => {
	// リモートユーザー: 既存のプロフィール（名前・説明）から年齢を判定して表示
	if (props.user.host) {
		const canceltest =
			/(\d{1,2})(yo|歳|sai)([以未])/.test(props.user.name ?? "") ||
			/(\d{1,2})(yo|歳|sai)([以未])/.test(props.user.description ?? "");
		const regtest =
			/(\d{1,2})(yo|歳|sai)([^以未]|$)/.test(props.user.name ?? "") ||
			/(\d{1,2})(yo|歳|sai)([^以未]|$)/.test(props.user.description ?? "");
		if (!regtest || canceltest) return props.user.birthday;
		const dyear =
			/(\d{1,2})(yo|歳|sai)([^以未]|$)/.exec(props.user.name ?? "")?.[1] ??
			/(\d{1,2})(yo|歳|sai)([^以未]|$)/.exec(
				props.user.description ?? "",
			)?.[1];
		if (dyear == null) return props.user.birthday;
		const dyearint = parseInt(dyear, 10);
		if (Number.isNaN(dyearint) || dyearint < 6 || dyearint > 122)
			return props.user.birthday;
		const today = new Date();
		let _birthday: Date;
		if (!props.user.birthday) {
			_birthday = new Date();
			_birthday.setMonth(_birthday.getMonth() - 6);
		} else {
			_birthday = new Date(props.user.birthday);
		}
		_birthday.setFullYear(today.getFullYear() - dyearint);
		_birthday.setHours(0, 0, 0, 0);
		const y8date = new Date();
		y8date.setFullYear(today.getFullYear() - dyearint);
		y8date.setHours(0, 0, 0, 0);
		if (_birthday > y8date) _birthday.setFullYear(_birthday.getFullYear() - 1);
		return `${String(_birthday.getFullYear()).padStart(4, "0")}-${String(_birthday.getMonth() + 1).padStart(2, "0")}-${String(_birthday.getDate()).padStart(2, "0")}`;
	}

	const pinnedAge = props.user.pinnedAge;
	if (pinnedAge == null || pinnedAge < 6 || pinnedAge > 122) {
		return props.user.birthday;
	}

	const today = new Date();
	let _birthday: Date;
	if (!props.user.birthday) {
		_birthday = new Date();
		_birthday.setMonth(_birthday.getMonth() - 6);
	} else {
		_birthday = new Date(props.user.birthday);
	}

	_birthday.setFullYear(today.getFullYear() - pinnedAge);
	_birthday.setHours(0);
	_birthday.setMinutes(0);
	_birthday.setSeconds(0);
	_birthday.setMilliseconds(0);

	const y8date = new Date();
	y8date.setFullYear(today.getFullYear() - pinnedAge);
	y8date.setHours(0);
	y8date.setMinutes(0);
	y8date.setSeconds(0);
	y8date.setMilliseconds(0);

	if (_birthday > y8date) _birthday.setFullYear(_birthday.getFullYear() - 1);

	return `${String(_birthday.getFullYear()).padStart(4, "0")}-${String(_birthday.getMonth() + 1).padStart(2, "0")}-${String(_birthday.getDate()).padStart(2, "0")}`;
});

const style = $computed(() => {
        if (
                props.user.bannerUrl == null ||
                (defaultStore.state.enableDataSaverMode &&
                        defaultStore.state.dataSaverDisabledBanner)
        )
                return {};

        const resolvedUrl = bannerImageUrl.value ?? props.user.bannerUrl;

        if (!resolvedUrl) return {};

        return {
                backgroundImage: `url(${resolvedUrl})`,
        };
});

const age = $computed(() => {
	return calcAge(birthday);
});

const nextBirthday = $computed(() => {
	if (!birthday) return 0;
	const today = new Date();
	today.setHours(0);
	today.setMinutes(0);
	today.setSeconds(0);
	today.setMilliseconds(0);

	const _birthday = new Date(today.getFullYear() + birthday?.replaceAll("-", "/")?.slice(4));
	_birthday.setHours(0, 0, 0, 0);

	_birthday.setFullYear(today.getFullYear());

	return _birthday >= today
		? Math.floor(
				(_birthday.valueOf() - today.valueOf()) / (24 * 60 * 60 * 1000)
		  )
		: Math.floor(
				(_birthday.setFullYear(_birthday.getFullYear() + 1) -
					today.valueOf()) /
					(24 * 60 * 60 * 1000)
		  );
});

const timeForThem = $computed(() => {
	const maybeCityNames = [
		props.user.location!,
		props.user
			.location!.replace(
				/[^A-Za-z0-9ÁĆÉǴÍḰĹḾŃÓṔŔŚÚÝŹáćéǵíḱĺḿńóṕŕśúýź\-\'\.\s].*/,
				""
			)
			.trim(),
		props.user.location!.replace(
			/[^A-Za-zÁĆÉǴÍḰĹḾŃÓṔŔŚÚÝŹáćéǵíḱĺḿńóṕŕśúýź\-\'\.].*/,
			""
		),
		props.user.location!.replace(
			/[^A-Za-zÁĆÉǴÍḰĹḾŃÓṔŔŚÚÝŹáćéǵíḱĺḿńóṕŕśúýź].*/,
			""
		),
		"Tokyo",
	];

	for (const city of maybeCityNames) {
		let tzInfo = cityTimezones.lookupViaCity(city);
		if (tzInfo.length == 0) continue;

		const tz = tzInfo[0].timezone;
		if (!tz) continue;

		const theirTime = new Date().toLocaleString("en-US", {
			timeZone: tz,
			hour12: false,
		});
		return ` (${theirTime.split(",")[1].trim().split(":")[0]}:${theirTime
			.split(" ")[1]
			.slice(-5, -3)})`;
	}

	return "";
});

function menu(ev) {
	os.popupMenu(
		getUserMenu(props.user, router),
		ev.currentTarget ?? ev.target
	);
}

function showBadges() {
	// user.badges には管理人／モデレーターは含まれないため、
	// プロフィール表示と同じ条件で合成エントリを追加する。
	const badges = [
		...mkBadge,
		...(props.user.isAdmin
			? [
					{
						key: "admin",
						name: i18n.ts.admin,
						icon: "ph-wrench ph-fill",
						color: "var(--badge)",
					},
			  ]
			: []),
		...(!props.user.isAdmin && props.user.isModerator
			? [
					{
						key: "moderator",
						name: i18n.ts.moderator,
						icon: "ph-wrench ph-bold",
						color: "var(--badge)",
					},
			  ]
			: []),
	];
	os.popup(MkBadgesDialog, { badges }, {}, "closed");
}

/**
 * バナーを追従させ、次の描画を予約する。
 * @remarks 予約済みIDの解除と破棄フラグを併用し、初回描画前の離脱でも停止する。
 * @returns なし
 * @internal
 */
function parallaxLoop() {
	if (parallaxDisposed) return;
	parallaxAnimationId = window.requestAnimationFrame(parallaxLoop);
	parallax();
}

function parallax() {
	const banner = bannerEl as any;
	if (banner == null) return;

	const top = getScrollPosition(rootEl);

	if (top < 0) return;

	const z = 1.75; // 奥行き(小さいほど奥)
	const pos = -(top / z);
	banner.style.backgroundPosition = `center calc(50% - ${pos}px)`;
}

function onResize() {
	if (rootEl) narrow = rootEl.clientWidth < 1000;
}

onMounted(() => {
	if ($i || props.user.host == null) {
		os.api("users/stats", {
			userId: props.user.id,
			simple: true,
		}).then((response) => {
			stats.value = response;
		});
	}
	narrow = rootEl!.clientWidth < 1000;
	// バナーを表示している場合のみパララックス用の requestAnimationFrame ループを開始する
	if (Object.keys(style).length > 0) {
		parallaxAnimationId = window.requestAnimationFrame(parallaxLoop);
	}
	window.addEventListener("resize", onResize);
});

onUnmounted(() => {
	parallaxDisposed = true;
	if (parallaxAnimationId !== null) {
		window.cancelAnimationFrame(parallaxAnimationId);
		parallaxAnimationId = null;
	}
	window.removeEventListener("resize", onResize);
});
</script>

<style lang="scss" scoped>
.ftskorzw {
	> .main {
		> .punished {
			font-size: 0.8em;
			padding: 1rem;
		}

		> .profile {
			> .main {
				position: relative;
				overflow: hidden;

				> .banner-container {
					position: relative;
					height: 15.625rem;
					overflow: hidden;
					background-size: cover;
					background-position: center;

					> .banner {
						height: 100%;
						background-color: #26233a;
						background-size: cover;
						background-position: center;
						box-shadow: 0 0 8rem var(--shadow) inset;
						will-change: background-position;

						&::after {
							content: "";
							background-image: var(--blur, inherit);
							position: fixed;
							inset: 0;
							background-size: cover;
							background-position: center;
							pointer-events: none;
							opacity: 0.1;
							filter: var(--blur, blur(10px));
						}
					}

					> .fade {
						position: absolute;
						bottom: 0;
						left: 0;
						width: 100%;
						height: 4.875rem;
						background: linear-gradient(
							transparent,
							rgba(#000, 0.7)
						);
					}

					> .followed {
						position: absolute;
						top: 0.625rem;
						left: 7.5rem;
						padding: 0.25rem 0.5rem;
						color: #fff;
						background: rgba(0, 0, 0, 0.7);
						font-size: 0.7em;
						border-radius: 0.375rem;
					}

					> .actions {
						position: absolute;
						top: 0.75rem;
						right: 0.75rem;
						padding: 0.5rem;
						border-radius: 1.5rem;

						> .menu {
							vertical-align: bottom;
							height: 1.9375rem;
							width: 1.9375rem;
							color: #fff;
							text-shadow: 0 0 0.5rem var(--shadow);
							font-size: 1rem;
						}

						> .koudoku {
							margin-left: 0.25rem;
							width: 1.9375rem;
							vertical-align: bottom;
						}
					}

					> .title {
						position: absolute;
						bottom: 0;
						left: 0;
						width: 100%;
						padding: 0 0 0.5rem 9.625rem;
						box-sizing: border-box;
						color: #fff;

						> .nameCollumn {
							display: block;
							> .name {
								margin: 0;
								line-height: 2rem;
								font-weight: bold;
								font-size: 1.8em;
								text-shadow: 0 0 0.5rem var(--shadow);
							}

							> .followed {
								position: relative;
								top: -0.25rem;
								left: 0.25rem;
								padding: 0.25rem 0.5rem;
								color: #fff;
								background: rgba(0, 0, 0, 0.6);
								font-size: 0.7em;
								border-radius: 1.5rem;
							}
						}

						> .bottom {
							> * {
								display: inline-block;
								margin-right: 1rem;
								line-height: 1.25rem;
								opacity: 0.8;

								&.username {
									font-weight: bold;
								}
							}
						}
					}
				}

				> .follow-container {
					position: relative;
					height: 3.75rem;
					overflow: hidden;
					background-size: cover;
					background-position: center;
					z-index: 100;
					pointer-events: none;

					> .fade {
						position: absolute;
						bottom: 0;
						left: 0;
						width: 100%;
						height: 4.875rem;
						background: linear-gradient(
							transparent,
							rgba(#000, 0.7)
						);
					}

					> .actions {
						position: absolute;
						top: 0.75rem;
						right: 0.75rem;
						padding: 0.5rem;
						border-radius: 1.5rem;
						pointer-events: auto;

						> .menu {
							vertical-align: bottom;
							height: 1.9375rem;
							width: 1.9375rem;
							color: var(--fg);
							font-size: 1rem;
						}

						> .koudoku {
							margin-left: 0.25rem;
							vertical-align: bottom;
						}
					}

					> .relation {
						position: absolute;
						// フォローボタン(.actions)と同じボックスモデル(top + padding)に
						// 揃えることで、チップとボタンの縦位置を両レイアウトで一致させる。
						top: 0.75rem;
						left: 9.125rem;
						padding: 0.5rem;
						pointer-events: auto;

						> .chip {
							display: inline-flex;
							align-items: center;
							justify-content: center;
							gap: 0.375rem;

							> i {
								font-size: 1.2em;
							}
							height: 1.9375rem;
							box-sizing: border-box;
							font-weight: bold;
							font-size: 0.875rem;
							color: var(--fg);
							background: var(--panel);
							border: solid 0.0625rem var(--divider);
							border-radius: 2rem;

							&:not(.full) {
								width: 1.9375rem;
							}

							&.full {
								padding: 0 0.75rem;
							}

							&.mutual {
								color: var(--accent);
								border-color: var(--accent);
							}

							> .label {
								white-space: nowrap;
							}
						}
					}

					> .title {
						position: absolute;
						bottom: 0;
						left: 0;
						width: 100%;
						padding: 0 0 0.5rem 9.625rem;
						box-sizing: border-box;
						color: #fff;

						> .name {
							display: block;
							margin: 0;
							line-height: 2rem;
							font-weight: bold;
							font-size: 1.8em;
							text-shadow: 0 0 0.5rem var(--shadow);
						}

						> .bottom {
							> * {
								display: inline-block;
								margin-right: 1rem;
								line-height: 1.25rem;
								opacity: 0.8;

								&.username {
									font-weight: bold;
								}
							}
						}
					}
				}

				> .title {
					display: none;
					text-align: center;
					padding: 3.125rem 0.5rem 1rem 0.5rem;
					font-weight: bold;
					border-bottom: solid 0.03125rem var(--divider);

					> .nameCollumn {
						display: block;
						> .name {
							margin: 0;
							align-content: center;
							line-height: 2rem;
							font-weight: bold;
							font-size: 1.8em;
							text-shadow: 0 0 0.5rem var(--shadow);
						}

						> .followed {
							position: relative;
							top: -0.25rem;
							left: 0.25rem;
							padding: 0.25rem 0.5rem;
							color: #fff;
							background: rgba(0, 0, 0, 0.6);
							font-size: 0.7em;
							border-radius: 1.5rem;
						}
					}

					> .followedWindow {
						position: relative;
						top: -1.5625rem;
						left: 5rem;
						padding: 0.25rem 0.5rem;
						color: #fff;
						background: rgba(0, 0, 0, 0.6);
						font-size: 0.7em;
						border-radius: 1.5rem;
					}

					> .bottom {
						> * {
							display: inline-block;
							margin-right: 0.5rem;
							opacity: 0.8;
						}
						> .badge {
							opacity: 1 !important;
						}
					}
				}

				> .avatar {
					display: block;
					position: absolute;
					top: 10.625rem;
					left: 1rem;
					z-index: 2;
					width: 7.5rem;
					height: 7.5rem;
					box-shadow: 0.0625rem 0.0625rem 0.1875rem rgba(#000, 0.2);
				}

				> .description {
					padding: 4.5rem 0.75rem 0.125rem 1.5rem;
					font-size: 0.95em;
					top: -3.4375rem;
					position: relative;

					> .empty {
						margin: 0;
						opacity: 0.5;
					}

					> .role {
						> .state {
							display: none;
							gap: 0.5rem;
							flex-wrap: wrap;
							margin-top: 0.25rem;

							&:empty {
								display: none;
							}

							> .suspended,
							> .silenced,
							> .moderator,
							> .admin {
								display: inline-block;
								border: solid 0.0625rem;
								border-radius: 0.375rem;
								padding: 0.125rem 0.375rem;
								font-size: 85%;
							}

							> .suspended,
							> .admin {
								color: var(--error);
								border-color: var(--error);
							}

							> .silenced {
								color: var(--warn);
								border-color: var(--warn);
							}

							> .moderator {
								color: var(--success);
								border-color: var(--success);
							}
						}
					}
				}

				> .fields {
					padding: 1.5rem;
					font-size: 0.9em;
					border-top: solid 0.03125rem var(--divider);

					> .field {
						display: flex;
						padding: 0;
						margin: 0;
						align-items: center;

						&:not(:last-child) {
							margin-bottom: 0.5rem;
						}

						> .name {
							width: 30%;
							overflow: hidden;
							white-space: nowrap;
							text-overflow: ellipsis;
							font-weight: bold;
							text-align: center;
						}

                                                > .value {
                                                        width: 70%;
                                                        overflow: hidden;
                                                        white-space: nowrap;
                                                        text-overflow: ellipsis;
                                                        margin: 0;

                                                        > i.verifiedLink {
                                                                margin-left: 0.25rem;
                                                                color: var(--success);
                                                        }
                                                }
                                        }

                                        &.system > .field > .name {
                                        }
                                }

				> .status {
					display: flex;
					padding: 1.5rem;
					border-top: solid 0.03125rem var(--divider);

					> a {
						flex: 1;
						text-align: center;

						&.active {
							color: var(--accent);
						}

						&:hover {
							text-decoration: none;
						}

						> b {
							display: block;
							line-height: 1rem;
						}

						> span {
							font-size: 70%;
						}
					}
				}
			}
		}

		> .contents {
			margin-top: var(--margin);
			> .content {
				margin-bottom: var(--margin);
			}
		}
	}

	&.max-width_500px {
		> .main {
			> .profile > .main {
				> .banner-container {
					height: 8.75rem;

					> .fade {
						display: none;
					}

					> .title {
						display: none;
					}
				}

				> .title {
					display: block;
				}

				> .avatar {
					top: 5.625rem;
					left: 0;
					right: 0;
					width: 5.75rem;
					height: 5.75rem;
					margin: auto;
				}

				> .description {
					padding: 1rem;
					text-align: center;
				}

				> .fields {
					padding: 1rem;
				}

				> .status {
					padding: 1rem;
				}

				> .description {
					top: -3.4375rem;
					position: relative;
				}

				> .follow-container {
					overflow: visible !important;
					> .actions {
						top: -6.875rem;
						right: 0;
					}
					> .relation {
						top: -6.875rem;
						left: 0;
					}
				}
			}

			> .contents {
				> .nav {
					font-size: 80%;
				}
			}
		}
	}

	&.wide {
		display: flex;
		width: 100%;

		> .main {
			width: 100%;
			min-width: 0;
		}

		> .sub {
			max-width: 21.875rem;
			min-width: 21.875rem;
			margin-left: var(--margin);
		}
	}
}

.notes {
	background: var(--tlPanel) !important;
	border-radius: var(--radius);
}
</style>
