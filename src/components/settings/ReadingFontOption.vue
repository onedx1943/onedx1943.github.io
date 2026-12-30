<script setup lang="ts">
import { useOptionPress } from '../../composables/useOptionPress'
import previews from '../../assets/reading-fonts.svg'
import type { ReadingFont } from '../../services/readingFonts'

const props = defineProps<{
  font: ReadingFont
  selected: boolean
  progress?: number
}>()
const emit = defineEmits<{ select: []; remove: [] }>()
const custom = props.font.value.startsWith('custom:')
const { press, move, cancelHold, endTouch, click, requestRemove } = useOptionPress(
  () => custom, () => emit('select'), () => emit('remove'),
)
</script>

<template>
  <button type="button" class="font-option" :aria-pressed="selected" :aria-label="font.label" :title="font.label"
    :aria-busy="progress !== undefined" :class="{ 'has-weight': font.weight }"
    @click="click" @pointerdown="press" @pointermove="move" @pointerleave="cancelHold" @pointerup="cancelHold"
    @pointercancel="cancelHold" @touchend="endTouch" @contextmenu="requestRemove" @keydown.delete="requestRemove">
    <template v-if="progress !== undefined">
      <i :style="{ transform: `scaleX(${progress / 100})` }" aria-hidden="true" />
      <span role="progressbar" :aria-label="font.label" :aria-valuenow="progress">下载中 {{ progress }}%</span>
    </template>
    <template v-else-if="font.url">
      <svg aria-hidden="true" :style="{ width: (font.weight ? 5 : font.label.length) + 'em' }">
        <use :href="`${previews}#${font.value}`" />
      </svg>
      <small v-if="font.weight">{{ font.weight }}</small>
    </template>
    <span v-else :style="{ fontFamily: font.family }">{{ font.label }}</span>
  </button>
</template>

<style scoped src="./ReadingFontOption.css"></style>
