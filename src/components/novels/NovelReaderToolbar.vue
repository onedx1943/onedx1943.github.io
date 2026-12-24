<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import { ChartPie, List, Maximize, Minimize } from '@lucide/vue'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import ReaderProgress from './ReaderProgress.vue'

const props = defineProps<{
  chapterIndex: number
  chapterCount: number
  immersive: boolean
  catalogOpen: boolean
  settingsOpen: boolean
}>()

const emit = defineEmits<{
  catalog: []
  settings: []
  toggleImmersive: []
  selectChapter: [index: number]
}>()

const { activePanel, closePanel } = usePlayerPanel()
const progressId = useId()
const progressOpen = ref(false)
const progressButton = ref<HTMLButtonElement | null>(null)

function syncProgress(event: ToggleEvent) {
  progressOpen.value = event.newState === 'open'
  if (!progressOpen.value) return
  if (props.catalogOpen) emit('catalog')
  if (activePanel.value) {
    closePanel()
    void nextTick(() => progressButton.value?.focus({ preventScroll: true }))
  }
}
</script>

<template>
  <aside class="reader-toolbar" aria-label="阅读工具">
    <div class="reader-toolbar-main">
      <button class="reader-toolbar-item" type="button" aria-label="章节目录、书签与全文搜索" title="章节目录、书签与全文搜索" aria-haspopup="dialog" :aria-expanded="catalogOpen" aria-controls="reader-catalog" @click="emit('catalog')">
        <List :size="20" aria-hidden="true" />
      </button>
      <button ref="progressButton" class="reader-toolbar-item" type="button" aria-label="阅读进度" title="阅读进度" :aria-expanded="progressOpen" :aria-controls="progressId" :popovertarget="progressId">
        <ChartPie :size="20" aria-hidden="true" />
      </button>
      <div :id="progressId" class="reader-toolbar-progress glass-surface" popover="auto" @toggle="syncProgress">
        <ReaderProgress :index="chapterIndex" :count="chapterCount" :label="`第 ${chapterIndex + 1}/${chapterCount} 章`" @select="emit('selectChapter', $event)" />
      </div>
      <button class="reader-toolbar-item" type="button" aria-label="阅读设置" title="阅读设置" :aria-expanded="settingsOpen" aria-controls="player-panel" @click="emit('settings')">
        <span class="reader-toolbar-type" aria-hidden="true">Aa</span>
      </button>
      <button class="reader-toolbar-item" type="button" :aria-label="immersive ? '退出沉浸阅读' : '沉浸阅读'" :title="immersive ? '退出沉浸阅读' : '沉浸阅读'" :aria-pressed="immersive" @click="emit('toggleImmersive')">
        <Minimize v-if="immersive" :size="20" aria-hidden="true" />
        <Maximize v-else :size="20" aria-hidden="true" />
      </button>
      <div class="reader-toolbar-listening">
        <slot name="listening" />
      </div>
      <slot name="book" />
    </div>
  </aside>
</template>

<style scoped src="./NovelReaderToolbar.css"></style>
