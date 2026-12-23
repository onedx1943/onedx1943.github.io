<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { X } from '@lucide/vue'
import { useRoute } from 'vue-router'
import IconButton from '../common/IconButton.vue'
import MusicSettings from '../settings/MusicSettings.vue'
import ListeningSettings from '../settings/ListeningSettings.vue'
import ReadingSettings from '../settings/ReadingSettings.vue'
import MusicQueue from '../music/MusicQueue.vue'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { useNowPlaying } from '../../composables/useNowPlaying'
import { useMusicPlayer } from '../../composables/useMusicPlayer'

const route = useRoute()
const { visible: nowPlayingVisible } = useNowPlaying()
const { activePanel, closePanel } = usePlayerPanel()
const readerPanel = computed(() => route.name === 'novel-reader' && !nowPlayingVisible.value)
const { queue } = useMusicPlayer()
const mobile = window.matchMedia('(max-width: 800px)')
const narrow = ref(mobile.matches)
const queueSheet = computed(() => narrow.value && !readerPanel.value && activePanel.value === 'queue')
const container = ref<HTMLElement | null>(null)
const heading = ref<HTMLElement | null>(null)
const titles = { 'music-settings': '音乐设置', 'listening-settings': '听书设置', 'reading-settings': '阅读设置', queue: '播放队列' }
const title = computed(() => activePanel.value ? titles[activePanel.value] : '')

function updateLayout() { narrow.value = mobile.matches }
watch([activePanel, queueSheet], () => {
  if (!activePanel.value) return
  if (container.value instanceof HTMLDialogElement && !container.value.open) container.value.showModal()
  heading.value?.focus({ preventScroll: true })
}, { flush: 'post' })

function onBackdrop(event: MouseEvent) {
  if (queueSheet.value && container.value && event.clientY < container.value.getBoundingClientRect().top) closePanel()
}
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open], [popover]:popover-open, [data-app-select-content]')) return
  if (activePanel.value) event.preventDefault()
  closePanel()
}
onMounted(() => {
  document.addEventListener('keydown', onEscape)
  mobile.addEventListener('change', updateLayout)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onEscape)
  mobile.removeEventListener('change', updateLayout)
})
</script>

<template>
  <Transition name="reader-panel" :css="readerPanel">
    <component :is="queueSheet ? 'dialog' : 'aside'" v-if="activePanel" id="player-panel" ref="container"
      class="player-panel" :class="{ 'is-reader-panel': readerPanel, 'glass-surface': !readerPanel, 'queue-sheet': queueSheet }"
      aria-labelledby="player-panel-heading" @cancel.prevent="closePanel" @click.self="onBackdrop">
      <header class="player-panel-heading">
        <h2 id="player-panel-heading" ref="heading" tabindex="-1">
          {{ title }}<span v-if="activePanel === 'queue'" aria-live="polite">{{ queue.length }} 首</span>
        </h2>
        <button v-if="readerPanel" type="button" aria-label="关闭侧栏" title="关闭侧栏" @click="closePanel"><X :size="20" aria-hidden="true" /></button>
        <IconButton v-else plain :label="queueSheet ? '关闭播放队列' : '关闭侧栏'" @click="closePanel"><X :size="20" aria-hidden="true" /></IconButton>
      </header>
      <div class="player-panel-content">
        <MusicSettings v-if="activePanel === 'music-settings'" compact @saved="closePanel" @cancel="closePanel" />
        <ListeningSettings v-else-if="activePanel === 'listening-settings'" compact @saved="closePanel" @cancel="closePanel" />
        <ReadingSettings v-else-if="activePanel === 'reading-settings'" />
        <MusicQueue v-else-if="activePanel === 'queue'" />
      </div>
    </component>
  </Transition>
</template>

<style scoped src="./PlayerPanel.css"></style>
