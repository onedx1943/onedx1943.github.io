<script setup lang="ts">
import { computed } from 'vue'
import { Timer } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import AppSelect from '../common/AppSelect.vue'

defineProps<{ compact?: boolean }>()
const { state, sleepTimer, remainingSeconds, setSleepTimer } = useSpeechPlayer()
const options = [
  { value: 0, label: '不定时' },
  { value: 'chapter' as const, label: '本章结束' },
  ...[15, 30, 45, 60].map(value => ({ value, label: `${value} 分钟` })),
]
const countdown = computed(() => {
  const seconds = remainingSeconds.value
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
</script>

<template>
  <div v-if="state === 'playing' || state === 'paused' || sleepTimer" class="sleep-timer" :class="{ 'is-compact': compact, 'is-set': sleepTimer }">
    <Timer :size="compact ? 20 : 17" aria-hidden="true" />
    <span v-if="!compact">定时关闭</span>
    <span v-if="remainingSeconds" class="timer-remaining" role="timer">{{ countdown }}</span>
    <span v-else-if="compact && sleepTimer">本章</span>
    <AppSelect compact :options="options" :model-value="sleepTimer" aria-label="定时关闭听书" title="定时关闭听书" @update:model-value="setSleepTimer" />
  </div>
</template>

<style scoped src="./SleepTimer.css"></style>
