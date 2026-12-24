<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { CircleAlert, Settings, X } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import type { StoredNovel } from '../../types/novel'
import IconButton from '../common/IconButton.vue'
import ReaderListeningControls from './ReaderListeningControls.vue'
import ReaderListeningIcon from './ReaderListeningIcon.vue'

const props = defineProps<{ novel: StoredNovel; disabled?: boolean; detached?: boolean }>()
const emit = defineEmits<{ start: []; return: []; fromHere: []; panelChange: [] }>()
const { state, book, segmentIndex, segmentCount, error, availabilityError, preparing } = useSpeechPlayer()
const { activePanel, togglePanel, closePanel: closeSettings } = usePlayerPanel()
const panelId = useId()
const panelOpen = ref(false)
watch(panelOpen, () => emit('panelChange'), { flush: 'post' })
const container = ref<HTMLElement | null>(null)
const toggleButton = ref<HTMLButtonElement | null>(null)
const active = computed(() => book.value?.id === props.novel.book.id)
const playing = computed(() => active.value && state.value === 'playing')
const message = computed(() => (active.value ? error.value : '') || availabilityError.value)
const description = computed(() => {
  if (message.value) return message.value
  if (active.value && preparing.value) return '正在准备内置语音…'
  if (active.value && (state.value === 'playing' || state.value === 'paused')) {
    const segment = segmentCount.value > 0 ? ` · 片段 ${Math.min(segmentIndex.value + 1, segmentCount.value)} / ${segmentCount.value}` : ''
    return `${playing.value ? '正在朗读' : '已暂停'} · ${book.value!.chapterTitle}${segment}`
  }
  if (active.value && state.value === 'ended') return '本书已朗读完毕。'
  return '从当前阅读位置开始，自动续读后续章节。'
})

function closePanel() {
  panelOpen.value = false
  toggleButton.value?.focus()
}

function toggleListening() {
  if (activePanel.value) {
    closeSettings()
    void nextTick(() => toggleButton.value?.focus({ preventScroll: true }))
  }
  panelOpen.value = !panelOpen.value
}

function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || !panelOpen.value) return
  if (document.querySelector('dialog:modal, [popover]:popover-open, [data-app-select-content]')) return
  event.preventDefault()
  closePanel()
}
onMounted(() => {
  document.addEventListener('keydown', onEscape)
  document.addEventListener('pointerdown', onOutside)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onEscape)
  document.removeEventListener('pointerdown', onOutside)
})

function openSettings() {
  panelOpen.value = false
  toggleButton.value?.focus()
  togglePanel('listening-settings')
}

function onOutside(event: Event) {
  if (panelOpen.value && !container.value?.contains(event.target as Node)) panelOpen.value = false
}
</script>

<template>
  <section ref="container" class="novel-listening" aria-label="听书">
    <button
      ref="toggleButton"
      class="novel-listening-toggle"
      :disabled="disabled"
      :class="{ 'novel-listening-active': playing, 'novel-listening-has-error': message }"
      type="button"
      :aria-expanded="panelOpen"
      :aria-controls="panelId"
      :aria-label="message ? `听书：${message}` : '听书控制'"
      :title="message || '听书控制'"
      @click="toggleListening"
    >
      <CircleAlert v-if="message" :size="21" aria-hidden="true" />
      <ReaderListeningIcon v-else :active="panelOpen" />
    </button>
    <Transition name="listening" @after-leave="emit('panelChange')">
      <div v-show="panelOpen" :id="panelId" class="novel-listening-panel" :inert="!panelOpen">
        <div class="novel-listening-heading">
          <h2>听书</h2>
          <IconButton plain label="关闭听书控制" @click="closePanel">
            <X :size="18" aria-hidden="true" />
          </IconButton>
        </div>
        <p class="novel-listening-description" :class="{ 'novel-listening-error': message }" role="status">{{ description }}</p>
        <ReaderListeningControls :active="active" :detached="detached" @start="emit('start')"
          @return="emit('return'); closePanel()" @from-here="emit('fromHere'); closePanel()" />
        <div class="novel-listening-actions">
          <button class="button novel-listening-settings" type="button" aria-label="打开听书设置" :aria-expanded="activePanel === 'listening-settings'" aria-controls="player-panel" @click="openSettings">
            <Settings :size="16" aria-hidden="true" />听书设置
          </button>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped src="./NovelListening.css"></style>
