<script setup lang="ts">
import { MUSIC_RATES } from '../../services/musicSettings'
import AppStepSlider from '../common/AppStepSlider.vue'

defineProps<{ modelValue: number; autofocus?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

// 用档位索引等距排布，最后一档从 1.5 直接到 2。
function formatRate(index: number) {
  return String(MUSIC_RATES[index])
}
</script>

<template>
  <AppStepSlider v-slot="{ value }" class="music-rate-slider" label="播放倍速" :autofocus="autofocus"
    :model-value="MUSIC_RATES.indexOf(modelValue)" :min="0" :max="MUSIC_RATES.length - 1"
    :step="1" :tick-step="1" :label-step="1" :format="formatRate" @commit="emit('update:modelValue', MUSIC_RATES[$event])">
    <span>播放倍速</span><span class="music-rate-value">{{ formatRate(value) }}×</span>
  </AppStepSlider>
</template>

<style scoped src="./MusicRateSlider.css"></style>
