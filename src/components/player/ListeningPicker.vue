<script setup lang="ts">
import { ref, type Component } from 'vue'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import ReaderPickerDialog from '../novels/ReaderPickerDialog.vue'

defineProps<{ icon: Component; label: string; status: string; panelId?: string }>()
const emit = defineEmits<{ open: [] }>()
const open = ref(false)
</script>

<template>
  <button type="button" class="picker-trigger" :aria-controls="panelId" :aria-haspopup="panelId ? undefined : 'dialog'"
    :aria-expanded="panelId ? undefined : open" @click="panelId ? emit('open') : open = true">
    <component :is="icon" :size="19" :stroke-width="1.75" aria-hidden="true" />
    {{ label }}
    <span>{{ status }}</span>
    <ChevronRight :size="17" aria-hidden="true" />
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
