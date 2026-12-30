<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Headphones, LoaderCircle, Pause, Play, RotateCcw, Settings, X } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import SleepTimer from './SleepTimer.vue'

const { state, book, segmentIndex, segmentCount, error, availabilityError, preparing, toggle, clear } = useSpeechPlayer()
const { activePanel, togglePanel, closePanel } = usePlayerPanel()
const bookInfo = computed(() => book.value ? getNovelDisplayInfo(book.value.title) : null)
const failedCover = ref<string>()
const playing = computed(() => state.value === 'playing')
const actionLabel = computed(() => {
  if (state.value === 'playing') return '暂停听书'
  if (state.value === 'paused') return '继续听书'
  if (state.value === 'loading') return '正在准备听书'
  if (state.value === 'ended') return '重新听本章'
  if (state.value === 'error') return '重试听书'
  return '开始听书'
})
const actionDisabled = computed(() => !book.value || state.value === 'loading' || (!!availabilityError.value && !playing.value))
const problem = computed(() => error.value || (book.value ? availabilityError.value : ''))
const status = computed(() => {
  if (problem.value) return problem.value
  if (state.value === 'loading' || preparing.value) return '正在准备听书…'
  if (state.value === 'ended') return '本书已朗读完毕'
  return ''
})

function closePlayer() {
  clear()
  if (activePanel.value === 'listening-settings') closePanel()
  void nextTick(() => {
    if (activePanel.value) document.querySelector<HTMLElement>('#player-panel-heading')?.focus({ preventScroll: true })
    else {
      const destination = document.querySelector<HTMLElement>('#music-now-playing') ?? document.querySelector<HTMLElement>('#main-content')
      destination?.focus({ preventScroll: true })
    }
  })
}
</script>

<template>
  <footer v-if="book" class="speech-player glass-surface" aria-label="听书播放器">
    <div class="speech-player-track">
      <span class="speech-player-art" aria-hidden="true">
        <Headphones :size="21" :stroke-width="1.5" />
        <img v-if="book.coverUrl && book.coverUrl !== failedCover" :src="book.coverUrl" alt="" @error="failedCover = book?.coverUrl" />
      </span>
      <div class="speech-player-copy">
        <RouterLink class="speech-player-title" :to="{ name: 'novel-reader', params: { bookId: book.id } }" :title="bookInfo?.title">{{ bookInfo?.title }}</RouterLink>
        <p class="speech-player-detail" :title="bookInfo?.author ? `${bookInfo.author} · ${book.chapterTitle}` : book.chapterTitle">
          <span v-if="bookInfo?.author" class="speech-player-author">{{ bookInfo.author }}</span>
          <span v-if="bookInfo?.author" aria-hidden="true">·</span>
          <span class="speech-player-chapter">{{ book.chapterTitle }}</span>
        </p>
        <p v-if="status" class="speech-player-status" :class="{ 'speech-player-error': problem }" :title="status" role="status">{{ status }}</p>
      </div>
    </div>
    <div class="speech-player-controls" role="group" aria-label="听书播放控制">
      <button class="speech-player-toggle icon-swap" type="button" :aria-label="actionLabel" :title="actionLabel" :aria-busy="state === 'loading'" :disabled="actionDisabled" @click="toggle">
        <LoaderCircle v-if="state === 'loading'" :size="20" aria-hidden="true" />
        <Pause v-else-if="playing" :size="20" aria-hidden="true" />
        <RotateCcw v-else-if="state === 'ended' || state === 'error'" :size="20" aria-hidden="true" />
        <Play v-else :size="20" aria-hidden="true" />
      </button>
      <button class="speech-player-close" type="button" aria-label="关闭听书播放器" title="关闭播放器并停止听书" @click="closePlayer"><X :size="18" aria-hidden="true" /></button>
    </div>
    <div class="speech-player-tools">
      <p v-if="!preparing && (state === 'playing' || state === 'paused')" class="speech-player-progress"><i :class="{ 'is-playing': playing }" aria-hidden="true" />{{ playing ? '正在朗读' : '已暂停' }}<span v-if="segmentCount"> · 片段 {{ Math.min(segmentIndex + 1, segmentCount) }} / {{ segmentCount }}</span></p>
      <SleepTimer compact />
      <button class="speech-player-settings" type="button" aria-label="打开听书设置" title="听书设置" :aria-expanded="activePanel === 'listening-settings'" aria-controls="player-panel" @click="togglePanel('listening-settings')"><Settings :size="20" aria-hidden="true" /></button>
    </div>
  </footer>
</template>

<style scoped src="./SpeechPlayer.css"></style>
