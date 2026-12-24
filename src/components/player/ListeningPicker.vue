<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { ChevronDown, ChevronRight } from '@lucide/vue'

defineProps<{ label: string; status: string }>()
const dialog = ref<HTMLDialogElement>()
const open = ref(false)

async function show() {
  open.value = true
  await nextTick()
  dialog.value?.showModal()
}

function close() {
  dialog.value?.close()
  open.value = false
}

onBeforeUnmount(close)
</script>

<template>
  <button type="button" class="picker-trigger" aria-haspopup="dialog" :aria-expanded="open" @click="show">
    {{ label }}
    <span>{{ status }}<ChevronRight :size="17" aria-hidden="true" /></span>
  </button>
  <dialog ref="dialog" class="picker-dialog" :aria-label="label"
    @cancel.stop.prevent="close" @keydown.stop @pointerdown.stop @pointerup.stop @click.stop.self="close">
    <section v-if="open" class="picker-sheet glass-surface">
      <header class="picker-heading">
        <button type="button" :aria-label="'收起' + label" @click="close"><ChevronDown :size="24" aria-hidden="true" /></button>
        <h3>{{ label }}</h3>
      </header>
      <slot />
    </section>
  </dialog>
</template>

<style scoped src="./ListeningPicker.css"></style>
