<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { X } from '@lucide/vue'

const props = defineProps<{ open: boolean; title: string; busy?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const headingId = `dialog-${crypto.randomUUID()}`

function syncDialog() {
  if (props.open && !dialog.value?.open) dialog.value?.showModal()
  if (!props.open && dialog.value?.open) dialog.value.close()
}

function requestClose() {
  if (!props.busy) emit('close')
}

watch(() => props.open, syncDialog, { flush: 'post' })
onMounted(syncDialog)
</script>

<template>
  <dialog ref="dialog" class="app-dialog" :aria-labelledby="headingId" @cancel.prevent="requestClose">
    <header class="dialog-heading"><h2 :id="headingId">{{ title }}</h2><button type="button" class="dialog-close" :disabled="busy" aria-label="关闭弹窗" @click="requestClose"><X :size="20" aria-hidden="true" /></button></header>
    <slot />
  </dialog>
</template>

<style scoped src="./AppDialog.css"></style>
