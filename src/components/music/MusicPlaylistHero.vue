<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { ChevronLeft, Download, ListChecks, Play, RefreshCw, Trash2, X } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import AppActionMenu from '../common/AppActionMenu.vue'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import IconButton from '../common/IconButton.vue'
import MusicArtwork from './MusicArtwork.vue'

defineProps<{ title: string; count: number; kind: 'local' | 'github' | 'cache'; syncing: boolean; busy: boolean; syncDisabled: boolean; artwork?: string; cachedBytes: number }>()
defineEmits<{ back: []; play: []; sync: []; cancelSync: []; remove: []; batch: [] }>()

const actions = ref<HTMLElement | null>(null)
const summary = ref<HTMLElement | null>(null)
const compact = ref(false)
let observer: IntersectionObserver | undefined
function observeSummary() {
  if (!actions.value || !summary.value) return
  const top = parseFloat(getComputedStyle(actions.value).top) + actions.value.offsetHeight
  observer?.disconnect()
  observer = new IntersectionObserver(([entry]) => {
    compact.value = !entry.isIntersecting && entry.boundingClientRect.bottom <= top
  }, { rootMargin: `-${top}px 0px 0px` })
  observer.observe(summary.value)
}
onMounted(() => {
  observeSummary()
  window.addEventListener('resize', observeSummary)
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('resize', observeSummary)
})
</script>

<template>
  <header class="playlist-hero">
    <div ref="actions" class="playlist-actions">
      <IconButton plain label="返回歌单列表" @click="$emit('back')"><ChevronLeft :size="23" aria-hidden="true" /></IconButton>
      <Transition name="compact-title">
        <div v-if="compact" class="playlist-compact" aria-hidden="true">
          <Download v-if="kind === 'cache'" :size="20" />
          <MusicArtwork v-else :src="artwork" :bamboo="kind === 'github'" />
          <span>{{ title }}</span>
        </div>
      </Transition>
      <RouterLink v-if="kind === 'cache'" :to="{ name: 'settings', hash: '#settings-cache' }">管理缓存</RouterLink>
      <AppActionMenu v-else class="playlist-menu glass-surface" label="更多歌单操作">
        <template v-if="kind === 'github'">
          <button v-if="syncing" type="button" @click="$emit('cancelSync')"><X :size="17" aria-hidden="true" />取消同步</button>
          <button v-else type="button" :disabled="syncDisabled" @click="$emit('sync')"><RefreshCw :size="17" aria-hidden="true" />同步歌单</button>
        </template>
        <button type="button" :disabled="busy || syncing || !count" @click="$emit('batch')"><ListChecks :size="17" aria-hidden="true" />批量操作</button>
        <button type="button" class="playlist-remove" :disabled="busy || syncing" @click="$emit('remove')"><Trash2 :size="17" aria-hidden="true" />删除歌单</button>
      </AppActionMenu>
    </div>
    <div ref="summary" class="playlist-summary">
      <div v-if="kind === 'cache'" class="playlist-cover playlist-cache-cover"><Download :size="40" aria-hidden="true" /></div>
      <MusicArtwork v-else class="playlist-cover" :src="artwork" :bamboo="kind === 'github'" />
      <div class="playlist-info">
        <h1 :title="title">{{ title }}</h1>
        <p>
          <template v-if="kind !== 'cache'">{{ kind === 'github' ? 'GitHub' : '本地' }} · </template>
          <AppAnimatedNumber :value="count" /> 首<template v-if="kind === 'cache'"> · {{ (cachedBytes / 1024 / 1024).toFixed(1) }} MB</template>
        </p>
        <button type="button" class="button button-primary" :disabled="!count" @click="$emit('play')"><Play :size="16" fill="currentColor" aria-hidden="true" />播放全部</button>
      </div>
    </div>
  </header>
</template>

<style scoped src="./MusicPlaylistHero.css"></style>
