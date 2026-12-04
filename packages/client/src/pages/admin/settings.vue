<template>
	<div>
		<MkStickyContainer>
			<template #header
				><MkPageHeader
					:actions="headerActions"
					:tabs="headerTabs"
					:display-back-button="true"
			/></template>
			<MkSpacer :content-max="700" :margin-min="16" :margin-max="32">
				<FormSuspense :p="init">
					<div class="_formRoot">
						<FormInput v-model="name" class="_formBlock">
							<template #label>{{
								i18n.ts.instanceName
							}}</template>
						</FormInput>

						<FormTextarea v-model="description" class="_formBlock">
							<template #label>{{
								i18n.ts.instanceDescription
							}}</template>
						</FormTextarea>

						<FormInput v-model="tosUrl" class="_formBlock">
							<template #prefix
								><i class="ph-link-simple ph-bold ph-lg"></i
							></template>
							<template #label>{{ i18n.ts.tosUrl }}</template>
						</FormInput>

						<FormSplit :min-width="300">
							<FormInput
								v-model="maintainerName"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.maintainerName
								}}</template>
							</FormInput>

							<FormInput
								v-model="maintainerEmail"
								type="email"
								class="_formBlock"
							>
								<template #prefix
									><i
										class="ph-envelope-simple-open ph-bold ph-lg"
									></i
								></template>
								<template #label>{{
									i18n.ts.maintainerEmail
								}}</template>
							</FormInput>
						</FormSplit>

						<FormTextarea v-model="pinnedUsers" class="_formBlock">
							<template #label>{{
								i18n.ts.pinnedUsers
							}}</template>
							<template #caption>{{
								i18n.ts.pinnedUsersDescription
							}}</template>
						</FormTextarea>

						<FormSection>
							<MkRadios
								v-model="registrationMode"
								class="_formBlock"
							>
								<template #label>登録方式</template>
								<option value="open">誰でも登録できる</option>
								<option value="approval">
									承認制（トップページからは登録申請。招待 URL からは審査なし）
								</option>
								<option value="inviteOnly">招待 URL からのみ</option>
							</MkRadios>
							<FormInfo
								v-if="registrationMode === 'approval'"
								class="_formBlock"
								>登録申請ではメールアドレスの確認が必須です。申請は「登録申請」の画面で審査します。</FormInfo
							>

							<FormSwitch
								v-model="emailRequiredForSignup"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.emailRequiredForSignup
								}}</template>
							</FormSwitch>
						</FormSection>

						<FormSection>
							<template #label>登録前の確認項目</template>
							<div class="_formBlock" :class="$style.confirmHint">
								登録（登録申請）の最初の画面で、上から順に出して、それぞれにチェックしてもらいます。リンク先 URL を入れた項目は、そのリンクを開くまでチェックできません（サーバールールのページなど）。URL を空にすると、念押しの文になります（よく却下の理由になる点など）。
							</div>
							<div
								v-for="(item, index) in signupConfirmItems"
								:key="index"
								class="_formBlock"
								:class="$style.confirmRow"
							>
								<FormTextarea v-model="item.text">
									<template #label>文 {{ index + 1 }}</template>
								</FormTextarea>
								<FormInput v-model="item.url" type="url">
									<template #label>リンク先 URL（任意）</template>
								</FormInput>
								<div :class="$style.confirmRowButtons">
									<MkButton
										inline
										small
										:disabled="index === 0"
										@click="moveConfirmItem(index, -1)"
										><i class="ph-arrow-up ph-bold"></i
									></MkButton>
									<MkButton
										inline
										small
										:disabled="index === signupConfirmItems.length - 1"
										@click="moveConfirmItem(index, 1)"
										><i class="ph-arrow-down ph-bold"></i
									></MkButton>
									<MkButton
										inline
										small
										danger
										@click="signupConfirmItems.splice(index, 1)"
										><i class="ph-trash ph-bold"></i> 消す</MkButton
									>
								</div>
							</div>
							<MkButton
								class="_formBlock"
								@click="signupConfirmItems.push({ text: '', url: '' })"
								><i class="ph-plus ph-bold"></i> 項目を足す</MkButton
							>
						</FormSection>

						<FormSection>
							<FormSwitch
								v-model="enableRecommendedTimeline"
								class="_formBlock"
								>{{
									i18n.ts.enableRecommendedTimeline
								}}</FormSwitch
							>
							<FormTextarea
								v-model="recommendedInstances"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.recommendedInstances
								}}</template>
								<template #caption>{{
									i18n.ts.recommendedInstancesDescription
								}}</template>
							</FormTextarea>
						</FormSection>

						<FormSection>
							<FormSwitch
								v-model="enableLocalTimeline"
								class="_formBlock"
								>{{ i18n.ts.enableLocalTimeline }}</FormSwitch
							>
							<FormSwitch
								v-model="enableGlobalTimeline"
								class="_formBlock"
								>{{ i18n.ts.enableGlobalTimeline }}</FormSwitch
							>
							<FormInfo class="_formBlock">{{
								i18n.ts.disablingTimelinesInfo
							}}</FormInfo>
						</FormSection>

						<FormSection>
							<MkRadios
								v-model="defaultReaction"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.defaultReaction
								}}</template>
								<option value="⭐">
									<MkEmoji
										class="emoji"
										emoji="⭐"
										style="height: 1.7em"
									/>
								</option>
								<option value="👍">
									<MkEmoji
										class="emoji"
										emoji="👍"
										style="height: 1.7em"
									/>
								</option>
								<option value="❤️">
									<MkEmoji
										class="emoji"
										emoji="❤️"
										style="height: 1.7em"
									/>
								</option>
								<option value="custom">
									<FormInput
										v-model="defaultReactionCustom"
										class="_formBlock"
										:small="true"
										:placeholder="`:custom:`"
										style="margin: 0 0 !important"
									/>
								</option>
							</MkRadios>
						</FormSection>

						<FormSection>
							<template #label>{{ i18n.ts.theme }}</template>

							<FormInput v-model="iconUrl" class="_formBlock">
								<template #prefix
									><i class="ph-link-simple ph-bold ph-lg"></i
								></template>
								<template #label>{{
									i18n.ts.iconUrl
								}}</template>
							</FormInput>

							<FormInput v-model="bannerUrl" class="_formBlock">
								<template #prefix
									><i class="ph-link-simple ph-bold ph-lg"></i
								></template>
								<template #label>{{
									i18n.ts.bannerUrl
								}}</template>
							</FormInput>

							<FormInput
								v-model="logoImageUrl"
								class="_formBlock"
							>
								<template #prefix
									><i class="ph-link-simple ph-bold ph-lg"></i
								></template>
								<template #label>{{
									i18n.ts.logoImageUrl
								}}</template>
							</FormInput>

							<FormInput
								v-model="backgroundImageUrl"
								class="_formBlock"
							>
								<template #prefix
									><i class="ph-link-simple ph-bold ph-lg"></i
								></template>
								<template #label>{{
									i18n.ts.backgroundImageUrl
								}}</template>
							</FormInput>

							<FormInput v-model="themeColor" class="_formBlock">
								<template #prefix
									><i class="ph-palette ph-bold ph-lg"></i
								></template>
								<template #label>{{
									i18n.ts.themeColor
								}}</template>
								<template #caption>#RRGGBB</template>
							</FormInput>

							<FormTextarea
								v-model="defaultLightTheme"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.instanceDefaultLightTheme
								}}</template>
								<template #caption>{{
									i18n.ts.instanceDefaultThemeDescription
								}}</template>
							</FormTextarea>

							<FormTextarea
								v-model="defaultDarkTheme"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.instanceDefaultDarkTheme
								}}</template>
								<template #caption>{{
									i18n.ts.instanceDefaultThemeDescription
								}}</template>
							</FormTextarea>
						</FormSection>

						<FormSection>
							<template #label>{{ i18n.ts.splash }}</template>

							<FormTextarea
								v-model="customMOTD"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.customMOTD
								}}</template>
								<template #caption>{{
									i18n.ts.customMOTDDescription
								}}</template>
							</FormTextarea>

							<FormTextarea
								v-model="customSplashIcons"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.customSplashIcons
								}}</template>
								<template #caption>{{
									i18n.ts.customSplashIconsDescription
								}}</template>
							</FormTextarea>
						</FormSection>

						<FormSection>
							<template #label>{{ i18n.ts.files }}</template>

							<FormSwitch
								v-model="cacheRemoteFiles"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.cacheRemoteFiles
								}}</template>
								<template #caption>{{
									i18n.ts.cacheRemoteFilesDescription
								}}</template>
							</FormSwitch>

							<FormSplit :min-width="280">
								<FormInput
									v-model="localDriveCapacityMb"
									type="number"
									class="_formBlock"
								>
									<template #label>{{
										i18n.ts.driveCapacityPerLocalAccount
									}}</template>
									<template #suffix>MB</template>
									<template #caption>{{
										i18n.ts.inMb
									}}</template>
								</FormInput>

								<FormInput
									v-model="remoteDriveCapacityMb"
									type="number"
									:disabled="!cacheRemoteFiles"
									class="_formBlock"
								>
									<template #label>{{
										i18n.ts.driveCapacityPerRemoteAccount
									}}</template>
									<template #suffix>MB</template>
									<template #caption>{{
										i18n.ts.inMb
									}}</template>
								</FormInput>
							</FormSplit>
						</FormSection>

						<FormSection>
							<template #label>ServiceWorker</template>

							<FormSwitch
								v-model="enableServiceWorker"
								class="_formBlock"
							>
								<template #label>{{
									i18n.ts.enableServiceworker
								}}</template>
								<template #caption>{{
									i18n.ts.serviceworkerInfo
								}}</template>
							</FormSwitch>

							<template v-if="enableServiceWorker">
								<FormButton
									class="_formBlock"
									@click="generateVapidKeys"
								>
									VAPID 鍵を自動生成
								</FormButton>
								<FormInput
									v-model="swPublicKey"
									class="_formBlock"
								>
									<template #prefix
										><i class="ph-key ph-bold ph-lg"></i
									></template>
									<template #label>Public key</template>
								</FormInput>

								<FormInput
									v-model="swPrivateKey"
									class="_formBlock"
								>
									<template #prefix
										><i class="ph-key ph-bold ph-lg"></i
									></template>
									<template #label>Private key</template>
								</FormInput>

								<FormInput
									v-model="swContactEmail"
									type="email"
									class="_formBlock"
								>
									<template #prefix
										><i class="ph-envelope ph-bold ph-lg"></i
									></template>
									<template #label>連絡先メールアドレス</template>
									<template #caption>
										VAPID の subject に使われます。メールアドレスの形式で入力してください。
										未設定のときはインスタンスの URL が使われます。
										不正な値を入れると一部の端末（特に Apple）へプッシュ通知が届かなくなります。
									</template>
								</FormInput>
							</template>
						</FormSection>

						<FormSection>
							<template #label>DeepL Translation</template>

							<FormInput
								v-model="deeplAuthKey"
								class="_formBlock"
							>
								<template #prefix
									><i class="ph-key ph-bold ph-lg"></i
								></template>
								<template #label>DeepL Auth Key</template>
							</FormInput>
							<FormSwitch v-model="deeplIsPro" class="_formBlock">
								<template #label>Pro account</template>
							</FormSwitch>
						</FormSection>

						<FormSection>
							<template #label>Libre Translate</template>

							<FormInput
								v-model="libreTranslateApiUrl"
								class="_formBlock"
							>
								<template #prefix
									><i class="ph-link ph-bold ph-lg"></i
								></template>
								<template #label
									>Libre Translate API URL</template
								>
							</FormInput>

							<FormInput
								v-model="libreTranslateApiKey"
								class="_formBlock"
							>
								<template #prefix
									><i class="ph-key ph-bold ph-lg"></i
								></template>
								<template #label
									>Libre Translate API Key</template
								>
							</FormInput>
						</FormSection>

						<FormSection>
							<template #label>{{ i18n.ts._openaiSettings.label }}</template>
							<template #caption>{{ i18n.ts._openaiSettings.apiKeyDescription }}</template>

							<FormInput
								v-model="openaiApiKey"
								type="password"
								class="_formBlock"
								:placeholder="openaiApiKeyIsSet ? '設定済み（変更する場合のみ入力）' : ''"
							>
								<template #prefix
									><i class="ph-key ph-bold ph-lg"></i
								></template>
								<template #label>{{ i18n.ts._openaiSettings.apiKey }}</template>
							</FormInput>

							<FormInput
								v-model="openaiModel"
								class="_formBlock"
								:placeholder="i18n.ts._openaiSettings.modelPlaceholder"
							>
								<template #label>{{ i18n.ts._openaiSettings.model }}</template>
								<template #caption>{{ i18n.ts._openaiSettings.modelDescription }}</template>
							</FormInput>

							<FormInput
								v-model="openaiBaseUrl"
								class="_formBlock"
							>
								<template #prefix
									><i class="ph-link ph-bold ph-lg"></i
								></template>
								<template #label>{{ i18n.ts._openaiSettings.baseUrl }}</template>
								<template #caption>{{ i18n.ts._openaiSettings.baseUrlDescription }}</template>
							</FormInput>
						</FormSection>
					</div>
				</FormSuspense>
			</MkSpacer>
		</MkStickyContainer>
	</div>
</template>

<script lang="ts" setup>
import { ref } from "vue";
import FormSwitch from "@/components/form/switch.vue";
import FormInput from "@/components/form/input.vue";
import FormTextarea from "@/components/form/textarea.vue";
import FormInfo from "@/components/MkInfo.vue";
import FormSection from "@/components/form/section.vue";
import FormSplit from "@/components/form/split.vue";
import FormSuspense from "@/components/form/suspense.vue";
import MkRadios from "@/components/form/radios.vue";
import MkButton from "@/components/MkButton.vue";
// NB: 「VAPID 鍵を自動生成」ボタンが FormButton の名前で使っているのに読み込まれていなかったので、ここで読み込む
import FormButton from "@/components/MkButton.vue";
import * as os from "@/os";
import { fetchInstance } from "@/instance";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";

let name: string | null = $ref(null);
let description: string | null = $ref(null);
let tosUrl: string | null = $ref(null);
let maintainerName: string | null = $ref(null);
let maintainerEmail: string | null = $ref(null);
let iconUrl: string | null = $ref(null);
let bannerUrl: string | null = $ref(null);
let logoImageUrl: string | null = $ref(null);
let backgroundImageUrl: string | null = $ref(null);
let themeColor: any = $ref(null);
let defaultLightTheme: any = $ref(null);
let defaultDarkTheme: any = $ref(null);
let enableLocalTimeline: boolean = $ref(false);
let enableGlobalTimeline: boolean = $ref(false);
let enableRecommendedTimeline: boolean = $ref(false);
let pinnedUsers: string = $ref("");
let customMOTD: string = $ref("");
let recommendedInstances: string = $ref("");
let customSplashIcons: string = $ref("");
let cacheRemoteFiles: boolean = $ref(false);
let localDriveCapacityMb: any = $ref(0);
let remoteDriveCapacityMb: any = $ref(0);
/** 登録方式（open / approval / inviteOnly） */
let registrationMode: "open" | "approval" | "inviteOnly" = $ref("open");
/** 登録前の確認項目。url は入力欄のため空文字も入る（保存時に空なら null にする） */
let signupConfirmItems: { text: string; url: string }[] = $ref([]);

/**
 * 確認項目を上下に動かす。
 *
 * @param index - 動かす項目
 * @param delta - -1 で上、1 で下
 */
function moveConfirmItem(index: number, delta: -1 | 1): void {
	const to = index + delta;
	if (to < 0 || to >= signupConfirmItems.length) return;
	const [item] = signupConfirmItems.splice(index, 1);
	signupConfirmItems.splice(to, 0, item);
}
let emailRequiredForSignup: boolean = $ref(false);
let enableServiceWorker: boolean = $ref(false);
let swPublicKey: any = $ref(null);
let swPrivateKey: any = $ref(null);
let swContactEmail: string | null = $ref(null);
let deeplAuthKey: string = $ref("");
let deeplIsPro: boolean = $ref(false);
let libreTranslateApiUrl: string = $ref("");
let libreTranslateApiKey: string = $ref("");
let openaiApiKey: string = $ref("");
let openaiApiKeyIsSet: boolean = $ref(false);
let openaiModel: string = $ref("");
let openaiBaseUrl: string = $ref("");
let defaultReaction: string = $ref("");
let defaultReactionCustom: string = $ref("");

async function init() {
	const meta = await os.api("admin/meta");
	name = meta.name;
	description = meta.description;
	tosUrl = meta.tosUrl;
	iconUrl = meta.iconUrl;
	bannerUrl = meta.bannerUrl;
	logoImageUrl = meta.logoImageUrl;
	backgroundImageUrl = meta.backgroundImageUrl;
	themeColor = meta.themeColor;
	defaultLightTheme = meta.defaultLightTheme;
	defaultDarkTheme = meta.defaultDarkTheme;
	maintainerName = meta.maintainerName;
	maintainerEmail = meta.maintainerEmail;
	enableLocalTimeline = !meta.disableLocalTimeline;
	enableGlobalTimeline = !meta.disableGlobalTimeline;
	enableRecommendedTimeline = !meta.disableRecommendedTimeline;
	pinnedUsers = meta.pinnedUsers.join("\n");
	customMOTD = meta.customMOTD.join("\n");
	customSplashIcons = meta.customSplashIcons.join("\n");
	recommendedInstances = meta.recommendedInstances.join("\n");
	cacheRemoteFiles = meta.cacheRemoteFiles;
	localDriveCapacityMb = meta.driveCapacityPerLocalUserMb;
	remoteDriveCapacityMb = meta.driveCapacityPerRemoteUserMb;
	// registrationMode を返さない古いサーバーでは、disableRegistration から読む
	registrationMode =
		meta.registrationMode ??
		(meta.disableRegistration ? "inviteOnly" : "open");
	signupConfirmItems = (meta.signupConfirmItems ?? []).map((item) => ({
		text: item.text,
		url: item.url ?? "",
	}));
	emailRequiredForSignup = meta.emailRequiredForSignup;
	enableServiceWorker = meta.enableServiceWorker;
	swPublicKey = meta.swPublickey;
	swPrivateKey = meta.swPrivateKey;
	swContactEmail = meta.swContactEmail;
	deeplAuthKey = meta.deeplAuthKey;
	deeplIsPro = meta.deeplIsPro;
	libreTranslateApiUrl = meta.libreTranslateApiUrl;
	libreTranslateApiKey = meta.libreTranslateApiKey;
	openaiApiKeyIsSet = meta.openaiApiKey === "***" || (meta.openaiApiKey != null && meta.openaiApiKey !== "");
	openaiApiKey = meta.openaiApiKey === "***" ? "" : (meta.openaiApiKey ?? "");
	openaiModel = meta.openaiModel ?? "";
	openaiBaseUrl = meta.openaiBaseUrl ?? "";
	defaultReaction = ["⭐", "👍", "❤️"].includes(meta.defaultReaction)
		? meta.defaultReaction
		: "custom";
	defaultReactionCustom = ["⭐", "👍", "❤️"].includes(meta.defaultReaction)
		? ""
		: meta.defaultReaction;
}

async function generateVapidKeys() {
	const { canceled } = await os.confirm({
		type: "warning",
		title: "VAPID 鍵を生成",
		text: "新しい鍵を保存すると、既存のプッシュ通知購読はすべて無効になります。続行しますか？",
	});
	if (canceled) return;

	const keys = await os.api("admin/generate-vapid-keys", {});
	swPublicKey = keys.publicKey;
	swPrivateKey = keys.privateKey;
	os.toast("VAPID 鍵を生成しました。保存ボタンで反映してください。");
}

function save() {
	if (defaultReaction === "custom") {
		defaultReaction = defaultReactionCustom;
	}
	os.apiWithDialog("admin/update-meta", {
		name,
		description,
		tosUrl,
		iconUrl,
		bannerUrl,
		logoImageUrl,
		backgroundImageUrl,
		themeColor: themeColor === "" ? null : themeColor,
		defaultLightTheme: defaultLightTheme === "" ? null : defaultLightTheme,
		defaultDarkTheme: defaultDarkTheme === "" ? null : defaultDarkTheme,
		maintainerName,
		maintainerEmail,
		disableLocalTimeline: !enableLocalTimeline,
		disableGlobalTimeline: !enableGlobalTimeline,
		disableRecommendedTimeline: !enableRecommendedTimeline,
		pinnedUsers: pinnedUsers.split("\n"),
		customMOTD: customMOTD.split("\n"),
		customSplashIcons: customSplashIcons.split("\n"),
		recommendedInstances: recommendedInstances.split("\n"),
		cacheRemoteFiles,
		localDriveCapacityMb: parseInt(localDriveCapacityMb, 10),
		remoteDriveCapacityMb: parseInt(remoteDriveCapacityMb, 10),
		// disableRegistration はサーバーが registrationMode に合わせてそろえる
		registrationMode,
		signupConfirmItems: signupConfirmItems
			.filter((item) => item.text.trim() !== "")
			.map((item) => ({
				text: item.text.trim(),
				url: item.url.trim() === "" ? null : item.url.trim(),
			})),
		emailRequiredForSignup,
		enableServiceWorker,
		swPublicKey,
		swPrivateKey,
		swContactEmail,
		deeplAuthKey,
		deeplIsPro,
		libreTranslateApiUrl,
		libreTranslateApiKey,
		...(openaiApiKey !== "" && { openaiApiKey }),
		openaiModel: openaiModel || null,
		openaiBaseUrl: openaiBaseUrl || null,
		defaultReaction,
	}).then(() => {
		fetchInstance();
	});
}

const headerActions = $computed(() => [
	{
		asFullButton: true,
		icon: "ph-check ph-bold ph-lg",
		text: i18n.ts.save,
		handler: save,
	},
]);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.general,
	icon: "ph-gear-six ph-bold ph-lg",
});
</script>

<style lang="scss" module>
.confirmHint {
	font-size: 0.85em;
	opacity: 0.8;
}

.confirmRow {
	padding: 12px;
	border-radius: 8px;
	background: var(--panel);
}

.confirmRowButtons {
	display: flex;
	gap: 6px;
	margin-top: 8px;
}
</style>
