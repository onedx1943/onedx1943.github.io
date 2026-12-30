<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { X } from '@lucide/vue'
import { useRoute } from 'vue-router'
import IconButton from '../common/IconButton.vue'
import AppToast from '../common/AppToast.vue'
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
const listeningSheet = computed(() => readerPanel.value && activePanel.value === 'listening-settings')
const modal = computed(() => queueSheet.value || (narrow.value && listeningSheet.value))
const container = ref<HTMLElement | null>(null)
const confirmation = ref<InstanceType<typeof AppToast>>()
const titles = { 'music-settings': '音乐设置', 'listening-settings': '听书设置', 'reading-settings': '阅读设置', queue: '播放队列' }
const title = computed(() => activePanel.value ? titles[activePanel.value] : '')

function updateLayout() { narrow.value = mobile.matches }
watch([activePanel, modal], () => {
  if (!activePanel.value) return
  if (container.value instanceof HTMLDialogElement && !container.value.open) container.value.showModal()
  container.value?.querySelector<HTMLElement>('#player-panel-heading')?.focus({ preventScroll: true })
}, { flush: 'post' })

function releasePanel(element: Element) {
  // 先解除原生模态，侧栏关闭后才能把焦点交还阅读页。
  if (element instanceof HTMLDialogElement) element.close()
  if (element instanceof HTMLElement) element.inert = true
}
async function saved() {
  closePanel()
  await nextTick()
  confirmation.value?.show('已保存')
}
function onBackdrop(event: MouseEvent) {
  if (!modal.value || !container.value) return
  const { left, right, top, bottom } = container.value.getBoundingClientRect()
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closePanel()
}
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open], [popover="auto"]:popover-open, [data-app-select-content]')) return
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
  <Transition name="reader-panel" @before-leave="releasePanel">
    <component :is="modal ? 'dialog' : 'aside'" v-if="activePanel" id="player-panel" ref="container"
      class="player-panel" :class="{ 'is-reader-panel': readerPanel, 'glass-surface': !readerPanel, 'queue-sheet': queueSheet, 'listening-sheet': listeningSheet }"
      aria-labelledby="player-panel-heading" @cancel.prevent="closePanel" @click.self="onBackdrop">
      <header v-if="activePanel !== 'listening-settings'" class="player-panel-heading">
        <h2 id="player-panel-heading" tabindex="-1">
          {{ title }}<span v-if="activePanel === 'queue'" aria-live="polite">{{ queue.length }} 首</span>
        </h2>
        <button v-if="readerPanel" type="button" aria-label="关闭侧栏" title="关闭侧栏" @click="closePanel"><X :size="20" aria-hidden="true" /></button>
        <IconButton v-else plain :label="queueSheet ? '关闭播放队列' : '关闭侧栏'" @click="closePanel"><X :size="20" aria-hidden="true" /></IconButton>
      </header>
      <Transition name="panel-swap">
        <div :key="activePanel" class="player-panel-content">
          <MusicSettings v-if="activePanel === 'music-settings'" compact @saved="saved" @cancel="closePanel" />
          <ListeningSettings v-else-if="activePanel === 'listening-settings'" compact :reader="readerPanel" @saved="saved" @cancel="closePanel" />
          <ReadingSettings v-else-if="activePanel === 'reading-settings'" />
          <MusicQueue v-else-if="activePanel === 'queue'" />
        </div>
      </Transition>
    </component>
  </Transition>
  <AppToast ref="confirmation" success />
</template>

<style scoped src="./PlayerPanel.css"></style>
