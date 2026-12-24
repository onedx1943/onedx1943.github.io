<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import previews from '../../assets/reading-fonts.svg'
import type { ReadingFont } from '../../services/readingFonts'

const props = defineProps<{
  font: ReadingFont
  selected: boolean
  progress?: number
}>()
const emit = defineEmits<{ select: []; remove: [] }>()
const custom = props.font.value.startsWith('custom:')
let timer: number | undefined
let held = false
let origin = { x: 0, y: 0 }

function cancelHold() {
  window.clearTimeout(timer)
  timer = undefined
}

function press(event: PointerEvent) {
  if (!custom || !event.isPrimary || event.button !== 0) return
  cancelHold()
  held = false
  origin = { x: event.clientX, y: event.clientY }
  timer = window.setTimeout(() => {
    held = true
    emit('remove')
  }, 500)
}

function move(event: PointerEvent) {
  if (timer !== undefined && Math.hypot(origin.x - event.clientX, origin.y - event.clientY) > 9) cancelHold()
}

function select(event: MouseEvent) {
  cancelHold()
  if (!held || !event.detail) emit('select')
}

function remove(event: Event) {
  if (!custom) return
  event.preventDefault()
  cancelHold()
  held = true
  emit('remove')
}

onBeforeUnmount(cancelHold)
</script>

<template>
  <button type="button" class="font-option" :aria-pressed="selected" :aria-label="font.label" :title="font.label"
    :aria-busy="progress !== undefined" :class="{ 'has-weight': font.weight }"
    @click="select" @pointerdown="press" @pointermove="move" @pointerleave="cancelHold" @pointerup="cancelHold"
    @pointercancel="cancelHold" @contextmenu="remove" @keydown.delete="remove">
    <template v-if="progress !== undefined">
      <i :style="{ width: progress + '%' }" aria-hidden="true" />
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
