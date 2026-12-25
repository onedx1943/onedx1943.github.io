<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Clock3, Timer } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import AppSelect from '../common/AppSelect.vue'
import AppStepSlider from '../common/AppStepSlider.vue'
import ListeningPicker from './ListeningPicker.vue'

defineProps<{ compact?: boolean }>()
const { state, sleepTimer, remainingSeconds, setSleepTimer } = useSpeechPlayer()
const options = computed(() => {
  const minutes = [15, 30, 45, 60]
  const value = sleepTimer.value
  if (typeof value === 'number' && value && !minutes.includes(value)) minutes.push(value)
  return [
    { value: 0, label: '不定时' },
    { value: 'chapter' as const, label: '本章结束' },
    ...minutes.sort((a, b) => a - b).map(value => ({ value, label: `${value} 分钟` })),
  ]
})
const pending = ref<number | 'chapter'>(0)
const running = computed(() => state.value === 'playing' || state.value === 'paused')
const selected = computed(() => running.value ? sleepTimer.value : pending.value)

function select(value: number | 'chapter') {
  if (value === selected.value) return
  if (running.value) setSleepTimer(value)
  else pending.value = value
}

// 开始听书会先清理上一本书的定时，预选项在播放开始后才计时。
watch(state, value => {
  if (value !== 'playing' || !pending.value) return
  setSleepTimer(pending.value)
  pending.value = 0
})
const countdown = computed(() => {
  const seconds = remainingSeconds.value
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
const status = computed(() => {
  if (selected.value === 'chapter') return '本章结束'
  if (remainingSeconds.value) return countdown.value
  return selected.value ? `${selected.value} 分钟` : '不定时'
})

function formatMinutes(value: number) {
  return value === 0 ? '关' : String(value)
}
</script>

<template>
  <ListeningPicker v-if="!compact" :icon="Clock3" label="定时关闭" :status="status">
    <AppStepSlider autofocus label="定时分钟数" :model-value="selected === 'chapter' ? 0 : selected" :format="formatMinutes"
      :min="0" :max="90" :step="1" :tick-step="5" :label-step="30" @commit="select" v-slot="{ value }">
      <template v-if="value === 0">{{ selected === 'chapter' ? '本章结束' : '不定时' }}</template>
      <template v-else-if="value === selected && remainingSeconds">播放 <span role="timer">{{ countdown }}</span> 后关闭</template>
      <template v-else>播放 {{ value }} 分钟后关闭</template>
    </AppStepSlider>
    <button type="button" class="timer-chapter" :aria-pressed="selected === 'chapter'" @click="select('chapter')">本章结束后关闭</button>
  </ListeningPicker>
  <div v-else-if="running || sleepTimer" class="sleep-timer" :class="{ 'is-set': sleepTimer }">
    <Timer :size="20" aria-hidden="true" />
    <span v-if="remainingSeconds" class="timer-remaining" role="timer">{{ countdown }}</span>
    <span v-else-if="sleepTimer">本章</span>
    <AppSelect compact :options="options" :model-value="sleepTimer" aria-label="定时关闭听书" title="定时关闭听书" @update:model-value="setSleepTimer" />
  </div>
</template>

<style scoped src="./SleepTimer.css"></style>
