<template>
  <div class="_formRoot">
    <FormSwitch data-setting-key="enableEmojiPickerOrder" v-model="enabled" class="_formBlock">{{ i18n.ts.enableEmojiPickerOrder }}</FormSwitch>
    <FormSlot data-setting-key="emojiPickerOrder">
      <template #label>{{ i18n.ts.emojiPickerOrder }}</template>
      <MkContainer :showHeader="false">
        <Sortable
          v-model="items"
          v-if="enabled"
          itemKey="id"
          :animation="150"
          :handle="'.' + $style.itemHandle"
          @start="(e) => e.item.classList.add('active')"
          @end="(e) => e.item.classList.remove('active')"
        >
          <template #item="{ element, index }">
            <div :class="$style.item">
              <button class="_button" :class="$style.itemHandle">
                <i class="ph-bold ph-list ph-lg"></i>
              </button>
              <span :class="$style.itemText">{{ getSectionLabel(element.type) }}</span>
              <button class="_button" :class="$style.itemRemove" @click="removeItem(index)">
                <i class="ph-bold ph-lg ph-x"></i>
              </button>
            </div>
          </template>
        </Sortable>
      </MkContainer>
    </FormSlot>
    <div class="_buttons" v-if="enabled">
      <FormButton :disabled="remainingSections.length === 0" @click="addItem"><i class="ph-bold ph-plus ph-lg"></i>{{ i18n.ts.addItem }}</FormButton>
      <FormButton primary class="save" @click="save"><i class="ph-bold ph-floppy-disk ph-lg"></i>{{ i18n.ts.save }}</FormButton>
    </div>
  </div>
</template>

<script lang="ts" setup>
/**
 * @packageDocumentation
 *
 * 絵文字ピッカーのカテゴリ順序を管理するページ。
 *
 * @remarks
 * 設定検索は各操作部品の `data-setting-key` を使って、該当項目へ移動し強調する。
 * 一覧から消した区分は、ピッカーで表示しない（`resolveEmojiPickerSectionOrder` を参照）。
 * 並び順は「保存」を押したときだけ反映する。有効化のスイッチはその場で反映する。
 * NOTE: 保存した並び順に重複や今は無い区分が入っていても、読み込み時に取り除く。
 *
 * @see {@link defaultStore}
 * @see {@link EMOJI_PICKER_ORDER_SECTIONS}
 * @internal
 */
import { ref, defineAsyncComponent, computed } from 'vue';
import FormSlot from '@/components/form/slot.vue';
import FormButton from '@/components/MkButton.vue';
import MkContainer from '@/components/MkContainer.vue';
import FormSwitch from '@/components/form/switch.vue';
import * as os from '@/os';
import { defaultStore } from '@/store';
import { i18n } from '@/i18n';
import { definePageMetadata } from '@/scripts/page-metadata';
import {
  EMOJI_PICKER_ORDER_SECTIONS,
  isEmojiPickerOrderSection,
  resolveEmojiPickerSectionOrder,
  type EmojiPickerOrderSection,
} from '@/scripts/emoji-picker-order';

const Sortable = defineAsyncComponent(() => import('vuedraggable').then(x => x.default));

/** 並び替え一覧の 1 行。`id` は vuedraggable の key 用で、保存はしない */
interface OrderItem {
  id: string;
  type: EmojiPickerOrderSection;
}

/**
 * 並び替えを有効にするか
 *
 * @remarks
 * NB: getter は `reactiveState` を読む。`defaultStore.state` はリアクティブではないので、
 * そちらを読むと値を変えても computed が作り直されず、リロードするまでスイッチと一覧が切り替わらない。
 *
 * @internal
 */
const enabled = computed<boolean>({
  get: () => defaultStore.reactiveState.enableEmojiPickerOrder.value,
  set: (value) => {
    void defaultStore.set('enableEmojiPickerOrder', value);
  },
});

/**
 * 区分の表示名を返す
 *
 * @remarks
 * 追加順カテゴリが有効なときは、未設定カテゴリの区分が追加順カテゴリとして表示されるので名前を合わせる。
 *
 * @param type - 区分の名前
 * @returns 表示名
 */
function getSectionLabel(type: EmojiPickerOrderSection): string {
  if (type === 'uncategorized' && defaultStore.state.enableEmojiPickerAddedOrderCategory) {
    return i18n.ts.addedOrderCategory;
  }
  return i18n.ts._emojiPickerSections[type];
}

let nextItemId = 0;

/**
 * 区分から一覧の 1 行を作る
 *
 * @param type - 区分の名前
 * @returns 一覧の 1 行
 */
function toItem(type: EmojiPickerOrderSection): OrderItem {
  return { id: String(nextItemId++), type };
}

// 保存済みの並び順から、知らない区分と重複を除いて一覧を作る（ピッカーと同じ解釈にそろえる）
const items = ref<OrderItem[]>(
  resolveEmojiPickerSectionOrder(true, defaultStore.state.emojiPickerOrder).map(toItem),
);

/** まだ一覧に無い（＝追加できる）区分 */
const remainingSections = computed(() =>
  EMOJI_PICKER_ORDER_SECTIONS.filter(k => !items.value.some(i => i.type === k)),
);

async function addItem() {
  // 全部並んでいるときは選択肢の無いダイアログになるので開かない（ボタンも無効にしている）
  if (remainingSections.value.length === 0) return;
  const { canceled, result } = await os.select({
    title: i18n.ts.addItem,
    items: remainingSections.value.map(k => ({ value: k, text: getSectionLabel(k) })),
  });
  if (canceled || !isEmojiPickerOrderSection(result)) return;
  items.value.push(toItem(result));
}

function removeItem(index: number) {
  items.value.splice(index, 1);
}

function save() {
  void defaultStore.set('emojiPickerOrder', items.value.map(x => x.type));
}

definePageMetadata({
  title: i18n.ts.emojiPickerOrder,
  icon: 'ph-list-bullets ph-bold ph-lg',
});
</script>

<style lang="scss" module>
.item {
  position: relative;
  display: block;
  line-height: 2.85rem;
  overflow: hidden;
  white-space: nowrap;
  color: var(--navFg);
}
.itemText {
  position: relative;
  font-size: 0.9em;
}
.itemRemove {
  position: absolute;
  z-index: 10000;
  width: 2rem;
  height: 2rem;
  color: #ff2a2a;
  right: 0.5rem;
  opacity: 0.8;
}
.itemHandle {
  cursor: move;
  width: 2rem;
  height: 2rem;
  margin: 0 0.5rem;
  opacity: 0.5;
}
</style>
