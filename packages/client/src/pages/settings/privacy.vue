<template>
	<div class="_formRoot">
		<FormSwitch data-setting-key="isLocked"
			v-model="isLocked"
			:disabled="isRemoteLocked"
			class="_formBlock"
			@update:modelValue="save()"
			>{{ i18n.ts.makeFollowManuallyApprove
			}}<template #caption>{{
				i18n.ts.lockedAccountInfo
			}}</template></FormSwitch
		>
		<FormSwitch data-setting-key="isRemoteLocked"
			v-model="isRemoteLocked"
			:disabled="!(!isLocked && !blockPostNotLocal)"
			class="_formBlock"
			@update:modelValue="save()"
			>{{ i18n.ts.makeFollowManuallyApproveToRemote
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span
			><template #caption>{{
				i18n.ts.lockedAccountToRemoteInfo
			}}</template></FormSwitch
		>
		<FormSwitch data-setting-key="autoAcceptFollowed"
			:disabled="!(isLocked || isRemoteLocked || blockPostNotLocal)"
			v-model="autoAcceptFollowed"
			class="_formBlock"
			@update:modelValue="save()"
			>{{ i18n.ts.autoAcceptFollowed }}</FormSwitch
		>
		<FormSwitch data-setting-key="isSilentLocked"
			:disabled="!(isLocked || isRemoteLocked || blockPostNotLocal)"
			v-model="isSilentLocked"
			class="_formBlock"
			@update:modelValue="save()"
			>{{ i18n.ts.makeFollowManuallyApproveSilent
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span
			><template #caption>{{
				i18n.ts.lockedAccountInfoSilent
			}}</template></FormSwitch
		>

		<FormSection>
			<FormSwitch data-setting-key="blockPostPublic"
				v-model="blockPostPublic"
				:disabled="instance.disableLocalTimeline"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.blockPostPublic
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span
				><template #caption>{{
					i18n.ts.blockPostPublicDescription
				}}</template></FormSwitch
			>
			<FormSwitch data-setting-key="blockPostHome"
				v-model="blockPostHome"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.blockPostHome
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span
				><template #caption>{{
					i18n.ts.blockPostHomeDescription
				}}</template></FormSwitch
			>
			<FormSwitch data-setting-key="blockPostNotLocal"
				v-model="blockPostNotLocal"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.blockPostNotLocal
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span
				><template #caption>{{
					i18n.ts.blockPostNotLocalDescription
				}}</template></FormSwitch
			>
			<FormSwitch data-setting-key="blockPostNotLocalPublic"
				v-model="blockPostNotLocalPublic"
				:disabled="!blockPostNotLocal"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.blockPostNotLocalPublic
				}}<span v-if="showMkkeySettingTips" class="_beta">{{
					i18n.ts.mkkey
				}}</span
				><template #caption>{{
					i18n.ts.blockPostNotLocalPublicDescription
				}}</template></FormSwitch
			>
		</FormSection>

		<FormSwitch data-setting-key="publicReactions"
			v-model="publicReactions"
			class="_formBlock"
			@update:modelValue="save()"
		>
			{{ i18n.ts.makeReactionsPublic }}
			<template #caption>{{
				i18n.ts.makeReactionsPublicDescription
			}}</template>
		</FormSwitch>

		<FormSwitch data-setting-key="isPublicLikeList"
			v-if="false"
			v-model="isPublicLikeList"
			class="_formBlock"
			@update:modelValue="save()"
		>
			{{ i18n.ts.isPublicLikeList }}
			<template #caption>{{
				i18n.ts.isPublicLikeListDescription
			}}</template>
		</FormSwitch>

		<FormSelect data-setting-key="ffVisibility"
			v-model="ffVisibility"
			class="_formBlock"
			@update:modelValue="save()"
		>
			<template #label>{{ i18n.ts.ffVisibility }}</template>
			<option value="public">{{ i18n.ts._ffVisibility.public }}</option>
			<option value="followers">
				{{ i18n.ts._ffVisibility.followers }}
			</option>
			<option value="private">{{ i18n.ts._ffVisibility.private }}</option>
			<template #caption>{{ i18n.ts.ffVisibilityDescription }}</template>
		</FormSelect>

		<FormSwitch data-setting-key="requireSigninToViewContents"
			v-if="showRequireSignin"
			v-model="requireSigninToViewContents"
			class="_formBlock"
			@update:modelValue="save()"
		>
			{{ i18n.ts.requireSigninToViewContents
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span>
			<template #caption>{{
				i18n.ts.requireSigninToViewContentsDescription
			}}</template>
		</FormSwitch>

		<FormSwitch data-setting-key="noCrawle"
			v-model="noCrawle"
			class="_formBlock"
			@update:modelValue="save()"
		>
			{{ i18n.ts.noCrawle }}
			<template #caption>{{ i18n.ts.noCrawleDescription }}</template>
		</FormSwitch>
		<FormSwitch data-setting-key="preventAiLearning" v-model="preventAiLearning" @update:model-value="save()">
			{{ i18n.ts.preventAiLearning
			}}<span class="_beta">{{ i18n.ts.beta }}</span>
			<template #caption>{{
				i18n.ts.preventAiLearningDescription
			}}</template>
		</FormSwitch>
		<FormSwitch data-setting-key="isExplorable"
			v-model="isExplorable"
			class="_formBlock"
			@update:modelValue="save()"
		>
			{{ i18n.ts.makeExplorable }}
			<template #caption>{{
				i18n.ts.makeExplorableDescription
			}}</template>
		</FormSwitch>
		<FormSwitch data-setting-key="isRemoteBlockExplorable"
			v-model="isRemoteBlockExplorable"
			:disabled="!isExplorable"
			class="_formBlock"
			@update:modelValue="save()"
		>
			{{ i18n.ts.makeNotExplorableRemote
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span>
			<template #caption>{{
				i18n.ts.makeNotExplorableRemoteDescription
			}}</template>
		</FormSwitch>

		<FormSection>
			<FormSwitch data-setting-key="rememberNoteVisibility"
				v-model="rememberNoteVisibility"
				class="_formBlock"
				@update:modelValue="save()"
				>{{ i18n.ts.rememberNoteVisibility }}</FormSwitch
			>
			<FormFolder data-setting-key="defaultNoteVisibilityFolder" v-if="!rememberNoteVisibility" class="_formBlock">
				<template #label>{{ i18n.ts.defaultNoteVisibility }}</template>
				<template v-if="defaultNoteVisibility === 'public'" #suffix>{{
					i18n.ts._visibility.public
				}}</template>
				<template
					v-else-if="defaultNoteVisibility === 'home'"
					#suffix
					>{{ i18n.ts._visibility.home }}</template
				>
				<template
					v-else-if="defaultNoteVisibility === 'followers'"
					#suffix
					>{{ i18n.ts._visibility.followers }}</template
				>
				<template
					v-else-if="defaultNoteVisibility === 'specified'"
					#suffix
					>{{ i18n.ts._visibility.specified }}</template
				>

				<FormSelect data-setting-key="defaultNoteVisibility" v-model="defaultNoteVisibility" class="_formBlock">
					<option value="public" v-if="!$i.isMiniSilenced">
						{{ i18n.ts._visibility.public }}
					</option>
					<option value="home">{{ i18n.ts._visibility.home }}</option>
					<option value="followers">
						{{ i18n.ts._visibility.followers }}
					</option>
					<option value="specified">
						{{ i18n.ts._visibility.specified }}
					</option>
				</FormSelect>
				<FormSwitch data-setting-key="defaultNoteLocalAndFollower"
					v-model="defaultNoteLocalAndFollower"
					class="_formBlock"
					>{{ i18n.ts._visibility.localAndFollower }}</FormSwitch
				>
				<FormSwitch data-setting-key="defaultNoteLocalOnly" v-model="defaultNoteLocalOnly" class="_formBlock">{{
					i18n.ts._visibility.localOnlyChannel
				}}</FormSwitch>
				<br />
				<FormSwitch data-setting-key="firstPostButtonVisibilityForce"
					v-model="firstPostButtonVisibilityForce"
					class="_formBlock"
					>{{ i18n.ts.firstPostButtonVisibilityForce }}</FormSwitch
				>
			</FormFolder>

			<FormFolder data-setting-key="secondPostButtonFolder" class="_formBlock">
				<template #label>{{ i18n.ts.secondPostButton }}</template>
				<template v-if="secondPostButton == false" #suffix>{{
					i18n.ts.buttonNone
				}}</template>
				<template
					v-if="
						secondPostButton == true &&
						secondPostVisibility === 'public'
					"
					#suffix
					>{{ i18n.ts._visibility.public }}</template
				>
				<template
					v-else-if="
						secondPostButton == true &&
						secondPostVisibility === 'l-public'
					"
					#suffix
					>{{ i18n.ts._visibility.localAndFollower }}</template
				>
				<template
					v-else-if="
						secondPostButton == true &&
						secondPostVisibility === 'home'
					"
					#suffix
					>{{ i18n.ts._visibility.home }}</template
				>
				<template
					v-else-if="
						secondPostButton == true &&
						secondPostVisibility === 'l-home'
					"
					#suffix
					>{{
						`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
					}}</template
				>
				<template
					v-else-if="
						secondPostButton == true &&
						secondPostVisibility === 's-home'
					"
					#suffix
					>{{ i18n.ts._visibility.semiPublic }}</template
				>
				<template
					v-else-if="
						secondPostButton == true &&
						secondPostVisibility === 'followers'
					"
					#suffix
					>{{ i18n.ts._visibility.followers }}</template
				>
				<template
					v-else-if="
						secondPostButton == true &&
						secondPostVisibility === 'specified'
					"
					#suffix
					>{{ i18n.ts._visibility.specified }}</template
				>

				<FormSwitch data-setting-key="secondPostButton" v-model="secondPostButton" class="_formBlock"
					>{{ i18n.ts.secondPostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>
				<FormSwitch data-setting-key="firstPostWideButton"
					v-if="secondPostButton"
					v-model="firstPostWideButton"
					class="_formBlock"
					>{{ i18n.ts.wideFirstPostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>
				<FormSwitch data-setting-key="secondPostWideButton"
					v-if="secondPostButton"
					v-model="secondPostWideButton"
					class="_formBlock"
					>{{ i18n.ts.widePostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>

				<FormSelect data-setting-key="secondPostVisibility" v-model="secondPostVisibility" class="_formBlock">
					<option value="public">
						{{ i18n.ts._visibility.public }}
					</option>
					<option value="l-public">
						{{ i18n.ts._visibility.localAndFollower }}
					</option>
					<option value="home">
						{{ i18n.ts._visibility.home }}
					</option>
					<option value="l-home">
						{{
							`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
						}}
					</option>
					<option
						v-if="canUseSemiPublic() || secondPostVisibility === 's-home'"
						value="s-home"
					>
						{{ i18n.ts._visibility.semiPublic }}
					</option>
					<option value="followers">
						{{ i18n.ts._visibility.followers }}
					</option>
					<option value="specified">
						{{ i18n.ts._visibility.specified }}
					</option>
				</FormSelect>
			</FormFolder>
			<FormFolder data-setting-key="thirdPostButtonFolder" v-if="secondPostButton" class="_formBlock">
				<template #label>{{ i18n.ts.thirdPostButton }}</template>
				<template v-if="thirdPostButton == false" #suffix>{{
					i18n.ts.buttonNone
				}}</template>
				<template
					v-if="
						thirdPostButton == true &&
						thirdPostVisibility === 'public'
					"
					#suffix
					>{{ i18n.ts._visibility.public }}</template
				>
				<template
					v-else-if="
						thirdPostButton == true &&
						thirdPostVisibility === 'l-public'
					"
					#suffix
					>{{ i18n.ts._visibility.localAndFollower }}</template
				>
				<template
					v-else-if="
						thirdPostButton == true &&
						thirdPostVisibility === 'home'
					"
					#suffix
					>{{ i18n.ts._visibility.home }}</template
				>
				<template
					v-else-if="
						thirdPostButton == true &&
						thirdPostVisibility === 'l-home'
					"
					#suffix
					>{{
						`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
					}}</template
				>
				<template
					v-else-if="
						thirdPostButton == true &&
						thirdPostVisibility === 's-home'
					"
					#suffix
					>{{ i18n.ts._visibility.semiPublic }}</template
				>
				<template
					v-else-if="
						thirdPostButton == true &&
						thirdPostVisibility === 'followers'
					"
					#suffix
					>{{ i18n.ts._visibility.followers }}</template
				>
				<template
					v-else-if="
						thirdPostButton == true &&
						thirdPostVisibility === 'specified'
					"
					#suffix
					>{{ i18n.ts._visibility.specified }}</template
				>

				<FormSwitch data-setting-key="thirdPostButton" v-model="thirdPostButton" class="_formBlock"
					>{{ i18n.ts.thirdPostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>
				<FormSwitch data-setting-key="thirdPostWideButton"
					v-if="thirdPostButton"
					v-model="thirdPostWideButton"
					class="_formBlock"
					>{{ i18n.ts.widePostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>

				<FormSelect data-setting-key="thirdPostVisibility" v-model="thirdPostVisibility" class="_formBlock">
					<option value="public">
						{{ i18n.ts._visibility.public }}
					</option>
					<option value="l-public">
						{{ i18n.ts._visibility.localAndFollower }}
					</option>
					<option value="home">
						{{ i18n.ts._visibility.home }}
					</option>
					<option value="l-home">
						{{
							`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
						}}
					</option>
					<option
						v-if="canUseSemiPublic() || thirdPostVisibility === 's-home'"
						value="s-home"
					>
						{{ i18n.ts._visibility.semiPublic }}
					</option>
					<option value="followers">
						{{ i18n.ts._visibility.followers }}
					</option>
					<option value="specified">
						{{ i18n.ts._visibility.specified }}
					</option>
				</FormSelect>
			</FormFolder>
			<FormFolder data-setting-key="fourthPostButtonFolder"
				v-if="secondPostButton && thirdPostButton"
				class="_formBlock"
			>
				<template #label>{{ i18n.ts.fourthPostButton }}</template>
				<template v-if="fourthPostButton == false" #suffix>{{
					i18n.ts.buttonNone
				}}</template>
				<template
					v-if="
						fourthPostButton == true &&
						fourthPostVisibility === 'public'
					"
					#suffix
					>{{ i18n.ts._visibility.public }}</template
				>
				<template
					v-else-if="
						fourthPostButton == true &&
						fourthPostVisibility === 'l-public'
					"
					#suffix
					>{{ i18n.ts._visibility.localAndFollower }}</template
				>
				<template
					v-else-if="
						fourthPostButton == true &&
						fourthPostVisibility === 'home'
					"
					#suffix
					>{{ i18n.ts._visibility.home }}</template
				>
				<template
					v-else-if="
						fourthPostButton == true &&
						fourthPostVisibility === 'l-home'
					"
					#suffix
					>{{
						`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
					}}</template
				>
				<template
					v-else-if="
						fourthPostButton == true &&
						fourthPostVisibility === 's-home'
					"
					#suffix
					>{{ i18n.ts._visibility.semiPublic }}</template
				>
				<template
					v-else-if="
						fourthPostButton == true &&
						fourthPostVisibility === 'followers'
					"
					#suffix
					>{{ i18n.ts._visibility.followers }}</template
				>
				<template
					v-else-if="
						fourthPostButton == true &&
						fourthPostVisibility === 'specified'
					"
					#suffix
					>{{ i18n.ts._visibility.specified }}</template
				>

				<FormSwitch data-setting-key="fourthPostButton" v-model="fourthPostButton" class="_formBlock"
					>{{ i18n.ts.fourthPostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>
				<FormSwitch data-setting-key="fourthPostWideButton"
					v-if="fourthPostButton"
					v-model="fourthPostWideButton"
					class="_formBlock"
					>{{ i18n.ts.widePostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>

				<FormSelect data-setting-key="fourthPostVisibility" v-model="fourthPostVisibility" class="_formBlock">
					<option value="public">
						{{ i18n.ts._visibility.public }}
					</option>
					<option value="l-public">
						{{ i18n.ts._visibility.localAndFollower }}
					</option>
					<option value="home">
						{{ i18n.ts._visibility.home }}
					</option>
					<option value="l-home">
						{{
							`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
						}}
					</option>
					<option
						v-if="canUseSemiPublic() || fourthPostVisibility === 's-home'"
						value="s-home"
					>
						{{ i18n.ts._visibility.semiPublic }}
					</option>
					<option value="followers">
						{{ i18n.ts._visibility.followers }}
					</option>
					<option value="specified">
						{{ i18n.ts._visibility.specified }}
					</option>
				</FormSelect>
			</FormFolder>
			<FormFolder data-setting-key="fifthPostButtonFolder"
				v-if="secondPostButton && thirdPostButton && fourthPostButton"
				class="_formBlock"
			>
				<template #label>{{ i18n.ts.fifthPostButton }}</template>
				<template v-if="fifthPostButton == false" #suffix>{{
					i18n.ts.buttonNone
				}}</template>
				<template
					v-if="
						fifthPostButton == true &&
						fifthPostVisibility === 'public'
					"
					#suffix
					>{{ i18n.ts._visibility.public }}</template
				>
				<template
					v-else-if="
						fifthPostButton == true &&
						fifthPostVisibility === 'l-public'
					"
					#suffix
					>{{ i18n.ts._visibility.localAndFollower }}</template
				>
				<template
					v-else-if="
						fifthPostButton == true &&
						fifthPostVisibility === 'home'
					"
					#suffix
					>{{ i18n.ts._visibility.home }}</template
				>
				<template
					v-else-if="
						fifthPostButton == true &&
						fifthPostVisibility === 'l-home'
					"
					#suffix
					>{{
						`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
					}}</template
				>
				<template
					v-else-if="
						fifthPostButton == true &&
						fifthPostVisibility === 's-home'
					"
					#suffix
					>{{ i18n.ts._visibility.semiPublic }}</template
				>
				<template
					v-else-if="
						fifthPostButton == true &&
						fifthPostVisibility === 'followers'
					"
					#suffix
					>{{ i18n.ts._visibility.followers }}</template
				>
				<template
					v-else-if="
						fifthPostButton == true &&
						fifthPostVisibility === 'specified'
					"
					#suffix
					>{{ i18n.ts._visibility.specified }}</template
				>

				<FormSwitch data-setting-key="fifthPostButton" v-model="fifthPostButton" class="_formBlock"
					>{{ i18n.ts.fifthPostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>
				<FormSwitch data-setting-key="fifthPostWideButton"
					v-if="fifthPostButton"
					v-model="fifthPostWideButton"
					class="_formBlock"
					>{{ i18n.ts.widePostButton
					}}<span v-if="showMkkeySettingTips" class="_beta">{{
						i18n.ts.mkkey
					}}</span></FormSwitch
				>

				<FormSelect data-setting-key="fifthPostVisibility" v-model="fifthPostVisibility" class="_formBlock">
					<option value="public">
						{{ i18n.ts._visibility.public }}
					</option>
					<option value="l-public">
						{{ i18n.ts._visibility.localAndFollower }}
					</option>
					<option value="home">
						{{ i18n.ts._visibility.home }}
					</option>
					<option value="l-home">
						{{
							`${i18n.ts._visibility.localAndFollower} (${i18n.ts._visibility.home})`
						}}
					</option>
					<option
						v-if="canUseSemiPublic() || fifthPostVisibility === 's-home'"
						value="s-home"
					>
						{{ i18n.ts._visibility.semiPublic }}
					</option>
					<option value="followers">
						{{ i18n.ts._visibility.followers }}
					</option>
					<option value="specified">
						{{ i18n.ts._visibility.specified }}
					</option>
				</FormSelect>
			</FormFolder>
		</FormSection>

		<FormSwitch data-setting-key="channelSecondPostButton"
			v-model="channelSecondPostButton"
			class="_formBlock"
			@update:modelValue="save()"
			>{{ i18n.ts.channelSecondPostButton
			}}<span v-if="showMkkeySettingTips" class="_beta">{{
				i18n.ts.mkkey
			}}</span></FormSwitch
		>
	</div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 投稿の公開範囲やアカウントの公開性を管理するページ。
 *
 * @remarks
 * 設定検索は各操作部品の `data-setting-key` を使って、該当項目へ移動し強調する。
 * 投稿ボタン（2〜5 番目）の種別のセミパブリック（`s-home`）は、使える権限があるときだけ選択肢に出す。
 * 「未ログインの人にコンテンツを見せない」も同じ権限で出す。権限を外された後も OFF に戻せるよう、ON の間は出したままにする。
 * 権限を外された後も選択済みの値が表示できるよう、選ばれているときは出したままにする（投稿時はホーム扱い）。
 *
 * @see {@link defaultStore}
 * @internal
 */
import {} from "vue";
import FormSwitch from "@/components/form/switch.vue";
import FormSelect from "@/components/form/select.vue";
import FormSection from "@/components/form/section.vue";
import FormFolder from "@/components/form/folder.vue";
import * as os from "@/os";
import { defaultStore } from "@/store";
import { i18n } from "@/i18n";
import { $i } from "@/account";
import { definePageMetadata } from "@/scripts/page-metadata";
import { instance } from "@/instance";
import { canUseSemiPublic } from "@/scripts/semi-public";
import { canRequireSigninToViewContents } from "@/scripts/signin-required";

let isLocked = $ref($i.isLocked);
let isSilentLocked = $ref($i.isSilentLocked);
let isRemoteLocked = $ref($i.isRemoteLocked);
let blockPostPublic = $ref($i.blockPostPublic || instance.disableLocalTimeline);
let blockPostHome = $ref($i.blockPostHome);
let blockPostNotLocal = $ref($i.blockPostNotLocal);
let blockPostNotLocalPublic = $ref($i.blockPostNotLocalPublic);
let autoAcceptFollowed = $ref($i.autoAcceptFollowed);
let noCrawle = $ref($i.noCrawle);
let requireSigninToViewContents = $ref($i.requireSigninToViewContents === true);
/** 設定を出すか。画面を開いた時点で決め、OFF にした直後に消えないようにする */
const showRequireSignin =
	canRequireSigninToViewContents() || requireSigninToViewContents;
let isExplorable = $ref($i.isExplorable);
let isRemoteBlockExplorable = $ref(!$i.isRemoteExplorable);
let isPublicLikeList = $ref($i.isPublicLikeList);
let publicReactions = $ref($i.publicReactions);
let ffVisibility = $ref($i.ffVisibility);
let preventAiLearning = $ref($i.preventAiLearning);

let defaultNoteVisibility = $computed(
	defaultStore.makeGetterSetter("defaultNoteVisibility")
);
let defaultNoteLocalOnly = $computed(
	defaultStore.makeGetterSetter("defaultNoteLocalOnly")
);
let defaultNoteLocalAndFollower = $computed(
	defaultStore.makeGetterSetter("defaultNoteLocalAndFollower")
);
let rememberNoteVisibility = $computed(
	defaultStore.makeGetterSetter("rememberNoteVisibility")
);
let firstPostButtonVisibilityForce = $computed(
	defaultStore.makeGetterSetter("firstPostButtonVisibilityForce")
);
let firstPostWideButton = $computed(
	defaultStore.makeGetterSetter("firstPostWideButton")
);
let secondPostButton = $computed(
	defaultStore.makeGetterSetter("secondPostButton")
);
let secondPostVisibility = $computed(
	defaultStore.makeGetterSetter("secondPostVisibility")
);
let secondPostWideButton = $computed(
	defaultStore.makeGetterSetter("secondPostWideButton")
);
let thirdPostButton = $computed(
	defaultStore.makeGetterSetter("thirdPostButton")
);
let thirdPostVisibility = $computed(
	defaultStore.makeGetterSetter("thirdPostVisibility")
);
let thirdPostWideButton = $computed(
	defaultStore.makeGetterSetter("thirdPostWideButton")
);
let fourthPostButton = $computed(
	defaultStore.makeGetterSetter("fourthPostButton")
);
let fourthPostVisibility = $computed(
	defaultStore.makeGetterSetter("fourthPostVisibility")
);
let fourthPostWideButton = $computed(
	defaultStore.makeGetterSetter("fourthPostWideButton")
);
let fifthPostButton = $computed(
	defaultStore.makeGetterSetter("fifthPostButton")
);
let fifthPostVisibility = $computed(
	defaultStore.makeGetterSetter("fifthPostVisibility")
);
let fifthPostWideButton = $computed(
	defaultStore.makeGetterSetter("fifthPostWideButton")
);
let channelSecondPostButton = $computed(
	defaultStore.makeGetterSetter("channelSecondPostButton")
);
const showMkkeySettingTips = $computed(
	defaultStore.makeGetterSetter("showMkkeySettingTips")
);

function save() {
	os.api("i/update", {
		isLocked: !!isLocked,
		isSilentLocked: !!isSilentLocked,
		isRemoteLocked: !!isRemoteLocked,
		autoAcceptFollowed: !!autoAcceptFollowed,
		blockPostPublic: !!blockPostPublic,
		blockPostHome: !!blockPostHome,
		blockPostNotLocal: !!blockPostNotLocal,
		blockPostNotLocalPublic: !!blockPostNotLocalPublic,
		noCrawle: !!noCrawle,
		...(showRequireSignin
			? { requireSigninToViewContents: !!requireSigninToViewContents }
			: {}),
		isExplorable: !!isExplorable,
		isRemoteExplorable: !isRemoteBlockExplorable,
		publicReactions: !!publicReactions,
		preventAiLearning: !!preventAiLearning,
		ffVisibility: ffVisibility,
		isPublicLikeList: true,
	});
}

const headerActions = $computed(() => []);

const headerTabs = $computed(() => []);

definePageMetadata({
	title: i18n.ts.privacy,
	icon: "ph-lock-open ph-bold ph-lg",
});
</script>
