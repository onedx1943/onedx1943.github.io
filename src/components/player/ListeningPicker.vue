<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import ReaderPickerDialog from '../novels/ReaderPickerDialog.vue'

defineProps<{ label: string; status: string }>()
const open = ref(false)
</script>

<template>
  <button type="button" class="picker-trigger" aria-haspopup="dialog" :aria-expanded="open" @click="open = true">
    {{ label }}
    <span>{{ status }}<ChevronRight :size="17" aria-hidden="true" /></span>
  </button>
  <ReaderPickerDialog v-if="open" v-slot="{ close }" class="picker-dialog" :label="label" @close="open = false">
    <section class="picker-sheet glass-surface">
      <header class="picker-heading">
        <button type="button" :aria-label="'收起' + label" @click="close"><ChevronDown :size="24" aria-hidden="true" /></button>
        <h3>{{ label }}</h3>
      </header>
      <slot />
    </section>
  </ReaderPickerDialog>
</template>

<style scoped src="./ListeningPicker.css"></style>
