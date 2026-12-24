<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'

defineProps<{ index: number; count: number; label: string }>()
const emit = defineEmits<{ select: [index: number] }>()
</script>

<template>
  <div class="reader-progress" role="group" aria-label="阅读进度">
    <button type="button" :disabled="index <= 0" @click="emit('select', index - 1)"><ChevronLeft :size="17" aria-hidden="true" />上一章</button>
    <span aria-live="polite">{{ label }}</span>
    <button type="button" :disabled="index >= count - 1" @click="emit('select', index + 1)">下一章<ChevronRight :size="17" aria-hidden="true" /></button>
  </div>
</template>

<style scoped src="./ReaderProgress.css"></style>
