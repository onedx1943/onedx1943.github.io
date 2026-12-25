<script setup lang="ts">
import { computed, ref } from 'vue'
import { Gauge, Pause, Play, RotateCcw, Settings, X } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { listeningVoiceLabel, SPEECH_RATE } from '../../services/listeningSettings'
import AppStepSlider from '../common/AppStepSlider.vue'
import ListeningPicker from '../player/ListeningPicker.vue'
import SleepTimer from '../player/SleepTimer.vue'

const props = defineProps<{ active: boolean; detached?: boolean }>()
const emit = defineEmits<{ settings: []; start: []; return: []; fromHere: [] }>()
const { settings, voices, saveSettings, state, availabilityError, toggle, clear } = useSpeechPlayer()
const rateError = ref('')
const playing = computed(() => props.active && state.value === 'playing')
const action = computed(() => {
  if (!props.active || state.value === 'idle') return '开始听书'
  if (state.value === 'playing') return '暂停听书'
  if (state.value === 'paused') return '继续听书'
  if (state.value === 'loading') return '正在准备听书…'
  return state.value === 'ended' ? '重新听本章' : '重试听书'
})

function formatRate(rate: number) {
  return rate.toFixed(1)
}

function changeRate(rate: number) {
  if (rate === settings.value.rate) return
  const result = saveSettings({ ...settings.value, rate })
  rateError.value = result.ok ? '' : result.error
}
</script>

<template>
  <div class="listening-controls">
    <ListeningPicker :icon="Settings" label="听书设置" :status="listeningVoiceLabel(settings.voiceURI, voices)"
      panel-id="player-panel" @open="emit('settings')" />
    <ListeningPicker :icon="Gauge" label="语速" :status="formatRate(settings.rate) + '×'">
      <AppStepSlider v-bind="SPEECH_RATE" autofocus label="语速" :model-value="settings.rate" :format="formatRate"
        :tick-step="SPEECH_RATE.step" :label-step="0.5" @commit="changeRate" v-slot="{ value }">
        {{ formatRate(value) }}×
      </AppStepSlider>
      <p v-if="rateError" role="alert">{{ rateError }}</p>
    </ListeningPicker>
    <SleepTimer />
    <div v-if="active && detached" class="listening-actions">
      <button type="button" @click="emit('return')">回到朗读处</button>
      <button type="button" :disabled="!!availabilityError" @click="emit('fromHere')">从这里听</button>
    </div>
    <div class="listening-actions">
      <button type="button" class="listening-play" :disabled="state === 'loading' || (!!availabilityError && !playing)"
        @click="active && state !== 'idle' ? toggle() : emit('start')">
        <Pause v-if="playing" :size="16" aria-hidden="true" />
        <RotateCcw v-else-if="active && (state === 'ended' || state === 'error')" :size="16" aria-hidden="true" />
        <Play v-else :size="16" aria-hidden="true" />
        {{ action }}
      </button>
      <button v-if="active" type="button" @click="clear"><X :size="17" aria-hidden="true" />关闭听书</button>
    </div>
  </div>
</template>

<style scoped src="./ReaderListeningControls.css"></style>
