<script setup lang="ts">
import { ChevronLeft, ChevronRight, List, Maximize, Minimize } from '@lucide/vue'

defineProps<{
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
</script>

<template>
  <aside class="reader-toolbar" aria-label="阅读工具">
    <div class="reader-toolbar-main">
      <button class="reader-toolbar-item" type="button" aria-label="章节目录、书签与全文搜索" title="章节目录、书签与全文搜索" aria-haspopup="dialog" :aria-expanded="catalogOpen" aria-controls="reader-catalog" @click="emit('catalog')">
        <List :size="20" aria-hidden="true" />
        <span>目录</span>
      </button>
      <button class="reader-toolbar-item" type="button" aria-label="阅读设置" title="阅读设置" :aria-expanded="settingsOpen" aria-controls="player-panel" @click="emit('settings')">
        <span class="reader-toolbar-type" aria-hidden="true">Aa</span>
        <span>排版</span>
      </button>
      <button class="reader-toolbar-item" type="button" :aria-label="immersive ? '退出沉浸阅读' : '沉浸阅读'" :title="immersive ? '退出沉浸阅读' : '沉浸阅读'" :aria-pressed="immersive" @click="emit('toggleImmersive')">
        <Minimize v-if="immersive" :size="20" aria-hidden="true" />
        <Maximize v-else :size="20" aria-hidden="true" />
        <span>{{ immersive ? '退出' : '沉浸' }}</span>
      </button>
      <div class="reader-toolbar-listening">
        <slot name="listening" />
      </div>
      <div class="reader-toolbar-chapters" role="group" aria-label="切换章节">
        <button class="reader-toolbar-item" type="button" aria-label="上一章" title="上一章" :disabled="chapterIndex <= 0 || chapterCount === 0" @click="emit('selectChapter', chapterIndex - 1)"><ChevronLeft :size="18" aria-hidden="true" /><span>上一章</span></button>
        <button class="reader-toolbar-item" type="button" aria-label="下一章" title="下一章" :disabled="chapterIndex >= chapterCount - 1" @click="emit('selectChapter', chapterIndex + 1)"><ChevronRight :size="18" aria-hidden="true" /><span>下一章</span></button>
      </div>
      <slot name="book" />
    </div>
  </aside>
</template>

<style scoped src="./NovelReaderToolbar.css"></style>
