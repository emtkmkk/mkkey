<template>
	<div>
		<MkButton class="kudkigyw" :primary="block.primary" @click="click()">{{
			hpml.interpolate(block.text)
		}}</MkButton>
	</div>
</template>

<script lang="ts">
import { defineComponent, PropType, unref } from "vue";
import MkButton from "../MkButton.vue";
import * as os from "@/os";
import { $i } from "@/account";
import { pleaseLogin } from "@/scripts/please-login";
import { ButtonBlock } from "@/scripts/hpml/block";
import { Hpml } from "@/scripts/hpml/evaluator";

export default defineComponent({
	components: {
		MkButton,
	},
	props: {
		block: {
			type: Object as PropType<ButtonBlock>,
			required: true,
		},
		hpml: {
			type: Object as PropType<Hpml>,
			required: true,
		},
	},
	methods: {
		async click() {
			if (this.block.action === "dialog") {
				this.hpml.eval();
				os.alert({
					text: this.hpml.interpolateMfm(this.block.content),
				});
			} else if (this.block.action === "resetRandom") {
				this.hpml.updateRandomSeed(Math.random());
				this.hpml.eval();
			} else if (this.block.action === "pushEvent") {
				// 未ログインでは送信できないため、先にログインを促す
				if ($i == null) {
					pleaseLogin(location.pathname);
					return;
				}
				const sent = os.api("page-push", {
					pageId: this.hpml.page.id,
					event: this.block.event,
					...(this.block.var
						? {
								var: unref(this.hpml.vars)[this.block.var],
						  }
						: {}),
				});

				try {
					await sent;
				} catch (err) {
					os.alert({
						type: "error",
						text: err.message ?? String(err),
					});
					return;
				}
				os.alert({
					type: "success",
					text: this.hpml.interpolateMfm(this.block.message),
				});
			} else if (this.block.action === "callAiScript") {
				this.hpml.callAiScript(this.block.fn);
			}
		},
	},
});
</script>

<style lang="scss" scoped>
.kudkigyw {
	display: inline-block;
	min-width: 12.5rem;
	max-width: 28.125rem;
	margin: 0.5rem 0;
}
</style>
