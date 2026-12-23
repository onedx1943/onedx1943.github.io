<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { CircleAlert, Headphones, Pause, Play, RotateCcw, Settings, X } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import type { StoredNovel } from '../../types/novel'
import IconButton from '../common/IconButton.vue'
import SleepTimer from '../player/SleepTimer.vue'

const props = defineProps<{ novel: StoredNovel; disabled?: boolean; detached?: boolean }>()
const emit = defineEmits<{ start: []; return: []; fromHere: []; panelChange: [] }>()
const { state, book, segmentIndex, segmentCount, error, availabilityError, preparing, toggle } = useSpeechPlayer()
const { activePanel, togglePanel } = usePlayerPanel()
const descriptionId = useId()
const panelId = useId()
const panelOpen = ref(false)
watch(panelOpen, () => emit('panelChange'), { flush: 'post' })
const toggleButton = ref<HTMLButtonElement | null>(null)
const active = computed(() => book.value?.id === props.novel.book.id)
const playing = computed(() => active.value && state.value === 'playing')
const actionLabel = computed(() => {
  if (!active.value || state.value === 'idle') return '开始听书'
  if (state.value === 'playing') return '暂停听书'
  if (state.value === 'paused') return '继续听书'
  if (state.value === 'loading') return '正在准备听书…'
  if (state.value === 'ended') return '重新听本章'
  return '重试听书'
})
const actionDisabled = computed(() => props.disabled || state.value === 'loading' || (!!availabilityError.value && !playing.value))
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

function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || !panelOpen.value) return
  if (document.querySelector('dialog:modal, [popover]:popover-open, [data-app-select-content]')) return
  event.preventDefault()
  closePanel()
}
onMounted(() => document.addEventListener('keydown', onEscape))
onUnmounted(() => document.removeEventListener('keydown', onEscape))

function openSettings() {
  panelOpen.value = false
  toggleButton.value?.focus()
  togglePanel('listening-settings')
}

function handleAction() {
  if (actionDisabled.value) return
  if (active.value && state.value !== 'idle') toggle()
  else emit('start')
}
</script>

<template>
  <section class="novel-listening" aria-label="听书">
    <button
      ref="toggleButton"
      class="novel-listening-toggle"
      :class="{ 'novel-listening-active': playing, 'novel-listening-has-error': message }"
      type="button"
      :aria-expanded="panelOpen"
      :aria-controls="panelId"
      :aria-label="message ? `听书：${message}` : '听书控制'"
      :title="message || '听书控制'"
      @click="panelOpen = !panelOpen"
    >
      <CircleAlert v-if="message" :size="21" aria-hidden="true" />
      <Headphones v-else :size="21" aria-hidden="true" />
      <span>听书</span>
    </button>
    <Transition name="listening" @after-leave="emit('panelChange')">
      <div v-show="panelOpen" :id="panelId" class="novel-listening-panel" :inert="!panelOpen">
        <div class="novel-listening-heading">
          <h2>听书</h2>
          <IconButton plain label="关闭听书控制" @click="closePanel">
            <X :size="18" aria-hidden="true" />
          </IconButton>
        </div>
        <SleepTimer v-if="active" />
        <p :id="descriptionId" class="novel-listening-description" :class="{ 'novel-listening-error': message }" role="status">{{ description }}</p>
        <div class="novel-listening-actions">
          <template v-if="active && detached">
            <button class="button button-secondary" type="button" @click="emit('return'); closePanel()">回到朗读处</button>
            <button class="button button-secondary" type="button" :disabled="disabled || !!availabilityError" @click="emit('fromHere'); closePanel()">从这里听</button>
          </template>
          <button
            class="button button-primary"
            type="button"
            :aria-label="actionLabel"
            :aria-describedby="descriptionId"
            :disabled="actionDisabled"
            @click="handleAction"
          >
            <Pause v-if="playing" :size="16" aria-hidden="true" />
            <RotateCcw v-else-if="active && (state === 'ended' || state === 'error')" :size="16" aria-hidden="true" />
            <Play v-else :size="16" aria-hidden="true" />
            {{ actionLabel }}
          </button>
          <button class="button novel-listening-settings" type="button" aria-label="打开听书设置" :aria-expanded="activePanel === 'listening-settings'" aria-controls="player-panel" @click="openSettings">
            <Settings :size="16" aria-hidden="true" />听书设置
          </button>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped src="./NovelListening.css"></style>
