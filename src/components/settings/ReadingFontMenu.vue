<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ChevronDown, Plus } from '@lucide/vue'
import { useReadingFonts } from '../../composables/useReadingFonts'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { OPEN_FONTS, READING_FONTS, type ReadingFont } from '../../services/readingFonts'
import AppDialog from '../common/AppDialog.vue'
import AppSegments from '../common/AppSegments.vue'
import ReaderPickerDialog from '../novels/ReaderPickerDialog.vue'
import ReadingFontOption from './ReadingFontOption.vue'

defineProps<{ compact?: boolean; currentLabel: string }>()
const emit = defineEmits<{ close: [] }>()
const { settings, error: settingsError } = useReadingSettings()
const { customFonts, progress, error, select, importFont, remove } = useReadingFonts()
const list = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const importing = ref(false)
const deleting = ref(false)
const pending = ref<ReadingFont>()
const tabs = ['全部', '开源', '自定义'] as const
const tab = ref<typeof tabs[number]>('全部')
const groups = computed(() => ({
  全部: [...READING_FONTS, ...customFonts.value],
  开源: OPEN_FONTS,
  自定义: customFonts.value,
}))

function showTab(next: typeof tab.value) {
  tab.value = next
  if (list.value) list.value.scrollTop = 0
}

function revealSelection() {
  list.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
}

async function onImport() {
  const field = input.value
  const file = field?.files?.[0]
  if (!field || !file) return
  field.value = ''
  importing.value = true
  const imported = await importFont(file)
  importing.value = false
  if (!imported) return
  showTab('自定义')
  await nextTick()
  revealSelection()
}

async function confirmDelete() {
  if (!pending.value || deleting.value) return
  const index = groups.value[tab.value].indexOf(pending.value)
  deleting.value = true
  const removed = await remove(pending.value)
  deleting.value = false
  if (!removed) return
  pending.value = undefined
  await nextTick()
  // 列表为空时，唯一的按钮是本机字体导入入口。
  const buttons = list.value?.querySelectorAll('button')
  buttons?.[Math.min(index, buttons.length - 1)]?.focus({ preventScroll: true })
}
</script>

<template>
  <ReaderPickerDialog v-slot="{ close }" class="font-dialog" :class="{ 'is-mobile': compact }" label="字体"
    :mask-label="compact ? '返回排版设置' : undefined" @open="revealSelection" @close="emit('close')">
    <section class="font-panel glass-surface">
      <header class="font-heading">
        <button class="font-close" type="button" aria-label="收起字体面板" @click="close"><ChevronDown :size="24" aria-hidden="true" /></button>
        <div><h3 tabindex="-1" autofocus>字体</h3><p>当前选择 · {{ currentLabel }}</p></div>
        <button v-if="tab !== '自定义' || customFonts.length" class="font-import" type="button" :disabled="importing" @click="input?.click()">
          <Plus :size="17" aria-hidden="true" />{{ importing ? '导入中' : '导入' }}
        </button>
        <input ref="input" hidden type="file" accept=".ttf,.otf,.woff,.woff2" @cancel.stop @change="onImport">
      </header>
      <AppSegments class="font-tabs" label="字体分类" :count="tabs.length" :index="tabs.indexOf(tab)">
        <button v-for="name in tabs" :key="name" type="button" :aria-pressed="name === tab" @click="showTab(name)">
          {{ name }}<small>{{ groups[name].length }}</small>
        </button>
      </AppSegments>
      <p v-if="(error && !pending) || settingsError" class="font-error" role="alert">{{ error || settingsError }}</p>
      <div :key="tab" ref="list" class="font-list">
        <div v-if="!groups[tab].length" class="font-empty">
          <button type="button" class="button button-primary" :disabled="importing" @click="input?.click()">
            <Plus :size="17" aria-hidden="true" />{{ importing ? '正在导入…' : '从本机导入字体' }}
          </button>
          <p>支持 TTF、OTF、WOFF、WOFF2<br>字体仅保存在本机，不会上传</p>
        </div>
        <template v-else>
          <div class="font-grid">
            <ReadingFontOption v-for="font in groups[tab]" :key="font.value" :font="font" :progress="progress[font.value]"
              :selected="settings.font_family === font.value" @select="select(font)" @remove="error = ''; pending = font" />
          </div>
          <p v-if="tab === '自定义'" class="font-hint">{{ compact ? '长按' : '右键点击或长按' }}已导入的字体可删除</p>
        </template>
      </div>
    </section>
    <AppDialog class="delete-font" :open="!!pending" title="删除字体" hide-header :busy="deleting" @close="pending = undefined">
      <h2>删除「{{ pending?.label }}」？</h2>
      <p>仅删除阅读器中保存的字体副本，原文件会保留。</p>
      <p v-if="pending && error" class="font-error" role="alert">{{ error }}</p>
      <div class="delete-actions">
        <button type="button" class="button" autofocus :disabled="deleting" @click="pending = undefined">取消</button>
        <button type="button" class="button" :disabled="deleting" @click="confirmDelete">{{ deleting ? '正在删除…' : '删除' }}</button>
      </div>
    </AppDialog>
  </ReaderPickerDialog>
</template>

<style scoped src="./ReadingFontMenu.css"></style>
