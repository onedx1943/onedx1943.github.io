<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { X } from '@lucide/vue'
import { useRoute } from 'vue-router'
import MusicSettings from '../settings/MusicSettings.vue'
import ListeningSettings from '../settings/ListeningSettings.vue'
import ReadingSettings from '../settings/ReadingSettings.vue'
import MusicQueue from '../music/MusicQueue.vue'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { useNowPlaying } from '../../composables/useNowPlaying'

const route = useRoute()
const { visible: nowPlayingVisible } = useNowPlaying()
const { activePanel, closePanel } = usePlayerPanel()
const readerPanel = computed(() => route.name === 'novel-reader' && !nowPlayingVisible.value)
const heading = ref<HTMLElement | null>(null)
const titles = { 'music-settings': '音乐设置', 'listening-settings': '听书设置', 'reading-settings': '阅读设置', queue: '播放队列' }
const title = computed(() => activePanel.value ? titles[activePanel.value] : '')

watch(activePanel, async (panel) => { if (panel) { await nextTick(); heading.value?.focus({ preventScroll: true }) } })
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open], [popover]:popover-open, [data-app-select-content]')) return
  if (activePanel.value) event.preventDefault()
  closePanel()
}
onMounted(() => document.addEventListener('keydown', onEscape))
onUnmounted(() => document.removeEventListener('keydown', onEscape))
</script>

<template>
  <Transition name="reader-panel" :css="readerPanel">
    <aside v-if="activePanel" id="player-panel" class="player-panel" :class="{ 'is-reader-panel': readerPanel }" aria-labelledby="player-panel-heading">
      <header class="player-panel-heading"><h2 id="player-panel-heading" ref="heading" tabindex="-1">{{ title }}</h2><button type="button" aria-label="关闭侧栏" title="关闭侧栏" @click="closePanel"><X :size="20" aria-hidden="true" /></button></header>
      <div class="player-panel-content">
        <MusicSettings v-if="activePanel === 'music-settings'" compact @saved="closePanel" @cancel="closePanel" />
        <ListeningSettings v-else-if="activePanel === 'listening-settings'" compact @saved="closePanel" @cancel="closePanel" />
        <ReadingSettings v-else-if="activePanel === 'reading-settings'" />
        <MusicQueue v-else-if="activePanel === 'queue'" />
      </div>
    </aside>
  </Transition>
</template>

<style scoped src="./PlayerPanel.css"></style>
