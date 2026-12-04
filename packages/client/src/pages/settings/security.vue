<template>
	<div class="_formRoot">
		<FormSection data-setting-key="password" class="_formBlock">
			<template #label>{{ i18n.ts.password }}</template>
			<FormSlot>
				<FormButton primary @click="change()">{{
					i18n.ts.changePassword
				}}</FormButton>
			</FormSlot>
		</FormSection>

		<FormSection data-setting-key="twoStepAuthentication" class="_formBlock">
			<template #label>{{ i18n.ts.twoStepAuthentication }}</template>
			<X2fa />
		</FormSection>

		<FormSection data-setting-key="signinHistory" class="_formBlock">
			<template #label>{{ i18n.ts.signinHistory }}</template>
			<MkPagination :pagination="pagination" disable-auto-load>
				<template #empty>
					<FormInfo>{{ i18n.ts.noHistory }}</FormInfo>
				</template>
				<template #default="{ items }">
					<div v-panel class="signin-history">
						<div
							v-for="item in items"
							:key="item.id"
							class="signin-history-item"
						>
							<header>
								<i
									v-if="item.success"
									class="ph-check-circle ph-bold ph-lg icon succ"
								></i>
								<i
									v-else
									class="ph-x-circle ph-bold ph-lg icon fail"
								></i>
								<code class="ip _monospace">{{ item.ip }}</code>
								<MkTime :time="item.createdAt" class="time" />
							</header>
						</div>
					</div>
				</template>
			</MkPagination>
		</FormSection>

		<FormSection class="_formBlock">
			<FormSlot>
				<FormButton data-setting-key="regenerateLoginToken" danger @click="regenerateToken"
					><i class="ph-arrows-clockwise ph-bold ph-lg"></i>
					{{ i18n.ts.regenerateLoginToken }}</FormButton
				>
				<template #caption>{{
					i18n.ts.regenerateLoginTokenDescription
				}}</template>
			</FormSlot>
		</FormSection>
	</div>
</template>

<script lang="ts" setup>
import X2fa from "./2fa.vue";
import FormSection from "@/components/form/section.vue";
import FormSlot from "@/components/form/slot.vue";
import FormButton from "@/components/MkButton.vue";
import FormInfo from "@/components/MkInfo.vue";
import MkPagination from "@/components/MkPagination.vue";
import * as os from "@/os";
import { i18n } from "@/i18n";
import { definePageMetadata } from "@/scripts/page-metadata";

const pagination = {
	endpoint: "i/signin-history" as const,
	limit: 5,
};

async function change(): Promise<void> {
	const { canceled: canceled1, result: currentPassword } = await os.inputText(
		{
			title: i18n.ts.currentPassword,
			type: "password",
		}
	);
	if (canceled1) return;

	const { canceled: canceled2, result: newPassword } = await os.inputText({
		title: i18n.ts.newPassword,
		type: "password",
	});
	if (canceled2) return;

	const { canceled: canceled3, result: newPassword2 } = await os.inputText({
		title: i18n.ts.newPasswordRetype,
		type: "password",
	});
	if (canceled3) return;

	if (newPassword !== newPassword2) {
		os.alert({
			type: "error",
			text: i18n.ts.retypedNotMatch,
		});
		return;
	}

	os.apiWithDialog("i/change-password", {
		currentPassword,
		newPassword,
	});
}

function regenerateToken(): void {
	os.inputText({
		title: i18n.ts.password,
		type: "password",
	}).then(({ canceled, result: password }) => {
		if (canceled) return;
		os.api("i/regenerate-token", {
			password: password,
		});
	});
}

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.security,
	icon: "ph-lock ph-bold ph-lg",
});
</script>

<style lang="scss" scoped>
.signin-history {
	border-radius: 0.5rem;
	overflow: hidden;
}

.signin-history-item {
	padding: 1rem;

	&:first-child {
		border-top-left-radius: 0.375rem;
		border-top-right-radius: 0.375rem;
	}

	&:last-child {
		border-bottom-left-radius: 0.375rem;
		border-bottom-right-radius: 0.375rem;
	}

	&:not(:last-child) {
		border-bottom: solid 0.03125rem var(--divider);
	}

	> header {
		display: flex;
		align-items: center;

		> .icon {
			width: 1em;
			margin-right: 0.75em;

			&.succ {
				color: var(--success);
			}

			&.fail {
				color: var(--error);
			}
		}

		> .ip {
			flex: 1;
			min-width: 0;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			margin-right: 0.75rem;
		}

		> .time {
			margin-left: auto;
			opacity: 0.7;
		}
	}
}
</style>
