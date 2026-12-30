<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { X } from '@lucide/vue'
import IconButton from './IconButton.vue'

const props = defineProps<{ open: boolean; title: string; busy?: boolean; hideHeader?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const headingId = `dialog-${crypto.randomUUID()}`

function syncDialog() {
  const element = dialog.value
  if (!element) return
  if (props.open && !element.open) {
    element.inert = false
    element.showModal()
  } else if (!props.open && element.open) {
    element.close()
    element.inert = true
  }
}

function requestClose() {
  if (!props.busy) emit('close')
}

watch(() => props.open, syncDialog, { flush: 'post' })
onMounted(syncDialog)
</script>

<template>
  <dialog ref="dialog" class="app-dialog" :aria-label="hideHeader ? title : undefined"
    :aria-labelledby="hideHeader ? undefined : headingId" @cancel.prevent="requestClose">
    <header v-if="!hideHeader" class="dialog-heading">
      <h2 :id="headingId" tabindex="-1" autofocus>{{ title }}</h2>
      <IconButton plain label="关闭弹窗" :disabled="busy" @click="requestClose"><X :size="20" aria-hidden="true" /></IconButton>
    </header>
    <slot />
  </dialog>
</template>

<style scoped src="./AppDialog.css"></style>
