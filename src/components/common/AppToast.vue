<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Check } from '@lucide/vue'

defineProps<{ success?: boolean }>()
const toast = ref<HTMLElement>()
const message = ref('')
let timer: number | undefined

function hide() {
  window.clearTimeout(timer)
  toast.value?.hidePopover()
}

function show(text: string) {
  window.clearTimeout(timer)
  message.value = text
  toast.value?.showPopover()
  timer = window.setTimeout(hide, text.length > 16 ? 4500 : 1800)
}

onBeforeUnmount(hide)
defineExpose({ show, hide })
</script>

<template>
  <div ref="toast" class="app-toast" :class="{ 'is-success': success }" popover="manual" role="status">
    <Check v-if="success" :size="17" aria-hidden="true" />
    <slot :message="message">{{ message }}</slot>
  </div>
</template>

<style scoped src="./AppToast.css"></style>
