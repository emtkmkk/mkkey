<template>
	<!-- 招待 URL からでなく、承認制でもないとき（招待のみ）は案内だけを出す -->
	<div
		v-if="isClosed"
		style="white-space: pre-line; margin-bottom: 1rem; font-size: 0.8em"
	>
		<Mfm :text="i18n.ts.signupsDisabled" :is-note="false" />
	</div>
	<!-- 1 段目: 登録前の確認項目（サーバールールなど） -->
	<div v-else-if="step === 'confirm'" class="qlvuhzng _formRoot">
		<div class="_formBlock lead">
			{{ isApprovalRequest ? "登録申請の前に、次の項目を確認してください。" : "登録の前に、次の項目を確認してください。" }}
		</div>
		<div
			v-for="(item, index) in confirmItems"
			:key="index"
			class="_formBlock confirmItem"
		>
			<div class="confirmText">
				<a
					v-if="item.url"
					:href="item.url"
					class="_link"
					target="_blank"
					rel="noopener"
					@click="openedItems.add(index)"
					@auxclick="openedItems.add(index)"
					><i class="ph-arrow-square-out ph-bold"></i> {{ item.text }}</a
				>
				<span v-else>{{ item.text }}</span>
			</div>
			<MkSwitch
				v-model="checkedItems[index]"
				:disabled="item.url != null && !openedItems.has(index)"
			>
				{{
					item.url != null && !openedItems.has(index)
						? "リンクを開くとチェックできます"
						: "確認・理解しました"
				}}
			</MkSwitch>
		</div>
		<MkSwitch
			v-if="needsToSAgreement"
			v-model="ToSAgreement"
			class="_formBlock tou"
		>
			<I18n :src="i18n.ts.agreeTo">
				<template #0>
					<a
						:href="instance.tosUrl"
						class="_link"
						target="_blank"
						>{{ i18n.ts.tos }}</a
					>
				</template>
			</I18n>
		</MkSwitch>
		<MkButton
			class="_formBlock"
			primary
			:disabled="!allConfirmed"
			@click="step = 'form'"
			>{{ i18n.ts.next }}</MkButton
		>
	</div>
	<!-- 2 段目: 入力 -->
	<form
		v-else
		class="qlvuhzng _formRoot"
		autocomplete="new-password"
		@submit.prevent="onSubmit"
	>
		<div v-if="isApprovalRequest" class="_formBlock lead">
			入力した内容を運営が確認し、承認されるとアカウントが作られます。送信後に届くメールのリンクを開くと、申請が送信されます。
		</div>
		<div>
			<MkInput
				v-model="username"
				class="_formBlock"
				type="text"
				pattern="^[a-zA-Z0-9_]{1,20}$"
				:spellcheck="false"
				required
				data-cy-signup-username
				@update:modelValue="onChangeUsername"
			>
				<template #label
					>{{ i18n.ts.username }}
					<div
						v-tooltip:dialog="i18n.ts.usernameInfo"
						class="_button _help"
					>
						<i class="ph-question ph-bold"></i></div
				></template>
				<template #prefix>@</template>
				<template #suffix>@{{ host }}</template>
				<template #caption>
					<span v-if="usernameState === 'wait'" style="color: #6e6a86"
						><i
							class="ph-circle-notch ph-bold ph-lg fa-pulse ph-fw ph-lg"
						></i>
						{{ i18n.ts.checking }}</span
					>
					<span
						v-else-if="usernameState === 'ok'"
						style="color: var(--success)"
						><i class="ph-check ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.available }}</span
					>
					<span
						v-else-if="usernameState === 'unavailable'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.unavailable }}</span
					>
					<span
						v-else-if="usernameState === 'error'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.error }}</span
					>
					<span
						v-else-if="usernameState === 'invalid-format'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.usernameInvalidFormat }}</span
					>
					<span
						v-else-if="usernameState === 'min-range'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.tooShort }}</span
					>
					<span
						v-else-if="usernameState === 'max-range'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.tooLong }}</span
					>
				</template>
			</MkInput>
			<MkInput
				v-if="instance.emailRequiredForSignup || isApprovalRequest"
				v-model="email"
				class="_formBlock"
				:debounce="true"
				type="email"
				:spellcheck="false"
				required
				data-cy-signup-email
				@update:modelValue="onChangeEmail"
			>
				<template #label
					>{{ i18n.ts.emailAddress }}
					<div
						v-tooltip:dialog="i18n.ts._signup.emailAddressInfo"
						class="_button _help"
					>
						<i class="ph-question ph-bold"></i></div
				></template>
				<template #prefix
					><i class="ph-envelope-simple-open ph-bold ph-lg"></i
				></template>
				<template #caption>
					<span v-if="emailState === 'wait'" style="color: #6e6a86"
						><i
							class="ph-circle-notch ph-bold ph-lg fa-pulse ph-fw ph-lg"
						></i>
						{{ i18n.ts.checking }}</span
					>
					<span
						v-else-if="emailState === 'ok'"
						style="color: var(--success)"
						><i class="ph-check ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.available }}</span
					>
					<span
						v-else-if="emailState === 'unavailable:used'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts._emailUnavailable.used }}</span
					>
					<span
						v-else-if="emailState === 'unavailable:format'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts._emailUnavailable.format }}</span
					>
					<span
						v-else-if="emailState === 'unavailable:disposable'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts._emailUnavailable.disposable }}</span
					>
					<span
						v-else-if="emailState === 'unavailable:mx'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts._emailUnavailable.mx }}</span
					>
					<span
						v-else-if="emailState === 'unavailable:smtp'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts._emailUnavailable.smtp }}</span
					>
					<span
						v-else-if="emailState === 'unavailable:blockedDomain'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts._emailUnavailable.blockedDomain }}</span
					>
					<span
						v-else-if="emailState === 'unavailable'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.unavailable }}</span
					>
					<span
						v-else-if="emailState === 'error'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.error }}</span
					>
				</template>
			</MkInput>
			<MkInput
				v-model="password"
				class="_formBlock"
				type="password"
				autocomplete="new-password"
				required
				data-cy-signup-password
				@update:modelValue="onChangePassword"
			>
				<template #label>{{ i18n.ts.password }}</template>
				<template #prefix
					><i class="ph-lock ph-bold ph-lg"></i
				></template>
				<template #caption>
					<span
						v-if="passwordStrength == 'low'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.weakPassword }}</span
					>
					<span
						v-if="passwordStrength == 'medium'"
						style="color: var(--warn)"
						><i class="ph-check ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.normalPassword }}</span
					>
					<span
						v-if="passwordStrength == 'high'"
						style="color: var(--success)"
						><i class="ph-check ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.strongPassword }}</span
					>
				</template>
			</MkInput>
			<MkInput
				v-model="retypedPassword"
				class="_formBlock"
				type="password"
				autocomplete="new-password"
				required
				data-cy-signup-password-retype
				@update:modelValue="onChangePasswordRetype"
			>
				<template #label
					>{{ i18n.ts.password }} ({{ i18n.ts.retype }})</template
				>
				<template #prefix
					><i class="ph-lock ph-bold ph-lg"></i
				></template>
				<template #caption>
					<span
						v-if="passwordRetypeState == 'match'"
						style="color: var(--success)"
						><i class="ph-check ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.passwordMatched }}</span
					>
					<span
						v-if="passwordRetypeState == 'not-match'"
						style="color: var(--error)"
						><i class="ph-warning ph-bold ph-lg ph-fw ph-lg"></i>
						{{ i18n.ts.passwordNotMatched }}</span
					>
				</template>
			</MkInput>
			<template v-if="isApprovalRequest">
				<MkTextarea v-model="selfIntroduction" class="_formBlock">
					<template #label>自分を示す情報</template>
					<template #caption
						>ほかの SNS やサーバーのアカウント、知り合いのユーザー名など。「運営へのメッセージ」とどちらか一方は入力してください。（{{ selfIntroduction.length }} / {{ TEXT_MAX }}）</template
					>
				</MkTextarea>
				<MkTextarea v-model="requestMessage" class="_formBlock">
					<template #label>運営へのメッセージ</template>
					<template #caption
						>自己紹介や、登録したい理由など。（{{ requestMessage.length }} / {{ TEXT_MAX }}）</template
					>
				</MkTextarea>
			</template>
			<MkCaptcha
				v-if="instance.enableHcaptcha"
				ref="hcaptcha"
				v-model="hCaptchaResponse"
				class="_formBlock captcha"
				provider="hcaptcha"
				:sitekey="instance.hcaptchaSiteKey"
			/>
			<MkCaptcha
				v-if="instance.enableRecaptcha"
				ref="recaptcha"
				v-model="reCaptchaResponse"
				class="_formBlock captcha"
				provider="recaptcha"
				:sitekey="instance.recaptchaSiteKey"
			/>
			<MkButton
				class="_formBlock"
				type="submit"
				:disabled="shouldDisableSubmitting"
				gradate
				data-cy-signup-submit
				>{{ isApprovalRequest ? "登録申請を送る" : i18n.ts.start }}</MkButton
			>
		</div>
	</form>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 新規登録・登録申請のフォーム（ダイアログ MkSignupDialog と招待 URL のページから使う）。
 *
 * @remarks
 * - 2 段の画面。1 段目は登録前の確認項目（`signupConfirmItems`）と利用規約、2 段目は入力。
 *   確認項目がなく利用規約もなければ、1 段目は飛ばす。
 *   - リンクのある確認項目が 1 つ以上あれば、利用規約のチェックは出さない（そのリンクを開いて読んでもらう方で足りるため）
 *   - リンクのある項目は、そのリンクを開くまでチェックできない（D26）。開いたかは画面の中だけで見ている
 * - どの登録になるか：
 *   - 招待 URL から（`invitationCode` あり）: 招待コードを使った登録。審査なし
 *   - 承認制で招待コードなし: 登録申請。「自分を示す情報」「運営へのメッセージ」を足し、メールは必須。
 *     送るとアカウントは作られず、確認メールが届く（リンクを開くと申請が送られる）
 *   - 招待のみで招待コードなし: 案内文だけを出す（コードの入力欄はない。配ったコードは招待 URL で使う。D19）
 *   - 誰でも: 従来どおり
 * - `registrationMode` を知らない古いサーバー情報では、`disableRegistration` から招待のみ／誰でもと読む。
 *
 * @internal
 */
import { reactive } from "vue";
import getPasswordStrength from "syuilo-password-strength";
import { toUnicode } from "punycode/";
import MkButton from "./MkButton.vue";
import MkInput from "./form/input.vue";
import MkSwitch from "./form/switch.vue";
import MkTextarea from "./form/textarea.vue";
import MkCaptcha from "@/components/MkCaptcha.vue";
import * as config from "@/config";
import * as os from "@/os";
import { login } from "@/account";
import { instance } from "@/instance";
import { i18n } from "@/i18n";

const props = withDefaults(
	defineProps<{
		autoSet?: boolean;
		/** 招待 URL から開いたときの招待コード */
		invitationCode?: string | null;
	}>(),
	{
		autoSet: false,
		invitationCode: null,
	}
);

/** 自分を示す情報・運営へのメッセージの最大文字数（サーバーと同じ） */
const TEXT_MAX = 2048;

/** 登録方式。古いサーバー情報（registrationMode なし）は disableRegistration から読む */
const registrationMode: "open" | "approval" | "inviteOnly" =
	(instance as { registrationMode?: "open" | "approval" | "inviteOnly" })
		.registrationMode ??
	(instance.disableRegistration ? "inviteOnly" : "open");

/** 招待 URL から来たか */
const hasInvitation = !!props.invitationCode;

/** 登録申請（承認制で、招待コードなし）か */
const isApprovalRequest = registrationMode === "approval" && !hasInvitation;

/** 登録できない（招待のみで、招待コードなし）か */
const isClosed = registrationMode === "inviteOnly" && !hasInvitation;

/** 登録前の確認項目 */
const confirmItems: { text: string; url: string | null }[] =
	(instance as { signupConfirmItems?: { text: string; url: string | null }[] })
		.signupConfirmItems ?? [];

/** 開いたリンクの項目（番号） */
const openedItems = reactive(new Set<number>());

/** チェックした項目（番号 → チェックしたか） */
const checkedItems = reactive<Record<number, boolean>>({});

/**
 * 利用規約のチェックを出すか。
 *
 * @remarks
 * リンクのある確認項目が 1 つでもあれば出さない。サーバールールなどのページを開かせる確認項目で、
 * 規約を読んでもらう役目は果たせるため、同じ意味のチェックを重ねて求めない。
 */
const needsToSAgreement: boolean =
	!!instance.tosUrl && !confirmItems.some((item) => item.url != null);

/** いまの段。確認項目も利用規約のチェックもなければ、最初から入力の段 */
let step: "confirm" | "form" = $ref(
	confirmItems.length > 0 || needsToSAgreement ? "confirm" : "form",
);

/** 1 段目の項目にすべてチェックしたか */
const allConfirmed = $computed(
	(): boolean =>
		confirmItems.every((_, index) => checkedItems[index] === true) &&
		(!needsToSAgreement || ToSAgreement),
);

const emit = defineEmits<{
	(ev: "signup", user: Record<string, any>): void;
	(ev: "signupEmailPending"): void;
}>();

const host = toUnicode(config.host);

let hcaptcha = $ref();
let recaptcha = $ref();

let username: string = $ref("");
let password: string = $ref("");
let retypedPassword: string = $ref("");
let email = $ref("");
let selfIntroduction: string = $ref("");
let requestMessage: string = $ref("");
let usernameState:
	| null
	| "wait"
	| "ok"
	| "unavailable"
	| "error"
	| "invalid-format"
	| "min-range"
	| "max-range" = $ref(null);
let emailState:
	| null
	| "wait"
	| "ok"
	| "unavailable:used"
	| "unavailable:format"
	| "unavailable:disposable"
	| "unavailable:mx"
	| "unavailable:smtp"
	| "unavailable:blockedDomain"
	| "unavailable"
	| "error" = $ref(null);
let passwordStrength: "" | "low" | "medium" | "high" = $ref("");
let passwordRetypeState: null | "match" | "not-match" = $ref(null);
let submitting: boolean = $ref(false);
let ToSAgreement: boolean = $ref(false);
let hCaptchaResponse = $ref(null);
let reCaptchaResponse = $ref(null);

const shouldDisableSubmitting = $computed((): boolean => {
	return (
		submitting ||
		!allConfirmed ||
		(instance.enableHcaptcha && !hCaptchaResponse) ||
		(instance.enableRecaptcha && !reCaptchaResponse) ||
		passwordRetypeState === "not-match" ||
		// 登録申請では、自分を示す情報とメッセージのどちらか一方は必要（D6）
		(isApprovalRequest &&
			selfIntroduction.trim() === "" &&
			requestMessage.trim() === "") ||
		(isApprovalRequest &&
			(selfIntroduction.length > TEXT_MAX || requestMessage.length > TEXT_MAX))
	);
});

function onChangeUsername(): void {
	if (username === "") {
		usernameState = null;
		return;
	}

	{
		const err = !username.match(/^[a-zA-Z0-9_]+$/)
			? "invalid-format"
			: username.length < 2
			? "min-range"
			: username.length > 20
			? "max-range"
			: null;

		if (err) {
			usernameState = err;
			return;
		}
	}

	usernameState = "wait";

	os.api("username/available", {
		username,
	})
		.then((result) => {
			usernameState = result.available ? "ok" : "unavailable";
		})
		.catch(() => {
			usernameState = "error";
		});
}

function onChangeEmail(): void {
	if (email === "") {
		emailState = null;
		return;
	}

	emailState = "wait";

	os.api("email-address/available", {
		emailAddress: email,
	})
		.then((result) => {
			emailState = result.available
				? "ok"
				: result.reason === "used"
				? "unavailable:used"
				: result.reason === "format"
				? "unavailable:format"
				: result.reason === "disposable"
				? "unavailable:disposable"
				: result.reason === "mx"
				? "unavailable:mx"
				: result.reason === "smtp"
				? "unavailable:smtp"
				: result.reason === "blockedDomain"
				? "unavailable:blockedDomain"
				: "unavailable";
		})
		.catch(() => {
			emailState = "error";
		});
}

function onChangePassword(): void {
	if (password === "") {
		passwordStrength = "";
		return;
	}

	const strength = getPasswordStrength(password);
	passwordStrength =
		strength > 0.7 ? "high" : strength > 0.3 ? "medium" : "low";
}

function onChangePasswordRetype(): void {
	if (retypedPassword === "") {
		passwordRetypeState = null;
		return;
	}

	passwordRetypeState = password === retypedPassword ? "match" : "not-match";
}

function onSubmit(): void {
	if (submitting) return;
	submitting = true;

	os.api(
		"signup",
		{
			username,
			password,
			emailAddress: email,
			invitationCode: props.invitationCode ?? "",
			confirmItemsAgreed: confirmItems.length > 0 ? allConfirmed : undefined,
			...(isApprovalRequest
				? { selfIntroduction, message: requestMessage }
				: {}),
			"hcaptcha-response": hCaptchaResponse,
			"g-recaptcha-response": reCaptchaResponse,
		},
		undefined,
		true,
	)
		.then((res) => {
			// 204: メール確認待ち / 200+id: 即時登録完了（メール指定招待など）
			const completedImmediately =
				res != null && typeof res === "object" && "id" in res;

			if (isApprovalRequest) {
				// 登録申請: アカウントはまだない。確認メールのリンクで申請が送られる
				os.alert({
					type: "success",
					title: "確認メールを送りました",
					text: `${email} に確認メールを送りました。メールのリンクを開くと、登録申請が送信されます。リンクは 7 日間有効です。`,
				});
				emit("signupEmailPending");
			} else if (instance.emailRequiredForSignup && !completedImmediately) {
				os.alert({
					type: "success",
					title: i18n.ts._signup.almostThere,
					text: i18n.t("_signup.emailSent", { email }),
				});
				emit("signupEmailPending");
			} else {
				os.api("signin", {
					username,
					password,
				}).then((signinRes) => {
					emit("signup", signinRes);

					if (props.autoSet) {
						login(signinRes.i);
					}
				});
			}
		})
		.catch((err: { code?: string; message?: string }) => {
			submitting = false;
			hcaptcha.reset?.();
			recaptcha.reset?.();

			const text =
				err?.code === "INVITATION_EMAIL_MISMATCH"
					? i18n.ts._signup.invitationEmailMismatch
					: err?.code === "EMAIL_DOMAIN_BLOCKED"
					? i18n.ts._emailUnavailable.blockedDomain
					: err?.message ?? i18n.ts.somethingHappened;

			os.alert({
				type: "error",
				text,
			});
		});
}
</script>

<style lang="scss" scoped>
.qlvuhzng {
	.captcha {
		margin: 1rem 0;
	}

	.lead {
		font-size: 0.9em;
		opacity: 0.85;
	}

	.confirmItem {
		padding: 10px 12px;
		border-radius: 8px;
		background: var(--panel);
	}

	.confirmText {
		margin-bottom: 8px;
		white-space: pre-wrap;
	}
}
</style>
