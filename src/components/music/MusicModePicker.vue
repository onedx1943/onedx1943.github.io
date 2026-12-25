<script lang="ts">
import { Repeat, Repeat1, Shuffle } from '@lucide/vue'

export const musicModes = {
  list: { label: '列表循环', icon: Repeat },
  single: { label: '单曲循环', icon: Repeat1 },
  random: { label: '随机播放', icon: Shuffle },
}
const modeKeys = Object.keys(musicModes)
</script>

<script setup lang="ts">
import type { MusicSettings } from '../../services/musicSettings'
import AppSegments from '../common/AppSegments.vue'

defineProps<{ modelValue: MusicSettings['mode']; autofocus?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: MusicSettings['mode']] }>()
</script>

<template>
  <AppSegments class="music-mode-picker" label="播放模式" :count="modeKeys.length" :index="modeKeys.indexOf(modelValue)">
    <button v-for="(mode, key) in musicModes" :key="key" type="button" :aria-pressed="modelValue === key"
      :autofocus="autofocus && modelValue === key" @click="emit('update:modelValue', key)">
      <component :is="mode.icon" :size="16" aria-hidden="true" />{{ mode.label }}
    </button>
  </AppSegments>
</template>

<style scoped src="./MusicModePicker.css"></style>
