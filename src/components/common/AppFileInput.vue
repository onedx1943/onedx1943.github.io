<script setup lang="ts">
import { ref, useAttrs, useId, type StyleValue } from 'vue'
import { Upload } from '@lucide/vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ id?: string; accept?: string; disabled?: boolean; label?: string; invalid?: boolean; dropzone?: boolean }>(), { label: '选择 TXT 文件' })
const emit = defineEmits<{ change: [event: Event]; filesDropped: [files: FileList] }>()
const attrs = useAttrs()
const generatedId = useId()
const input = ref<HTMLInputElement | null>(null)
const dragDepth = ref(0)

function onDragEnter(event: DragEvent) {
  if (props.dropzone && !props.disabled && event.dataTransfer?.types.includes('Files')) dragDepth.value += 1
}

function onDragLeave() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function onDrop(event: DragEvent) {
  dragDepth.value = 0
  if (props.dropzone && !props.disabled && event.dataTransfer?.files.length) emit('filesDropped', event.dataTransfer.files)
}

function inputAttrs() {
  const forwarded = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'))
  if (props.invalid) forwarded['aria-invalid'] = true
  return forwarded
}

defineExpose({ focus: (options?: FocusOptions) => input.value?.focus(options) })
</script>

<template>
  <div class="app-file-input" :class="[attrs.class, { 'is-dropzone': dropzone, 'is-dragging': dragDepth > 0 && !disabled }]" :style="attrs.style as StyleValue" @dragenter.prevent="onDragEnter" @dragleave.prevent="onDragLeave" @dragover.prevent @drop.prevent="onDrop">
    <input :id="id ?? generatedId" ref="input" v-bind="inputAttrs()" class="file-native" type="file" :accept="accept" :disabled="disabled" @change="emit('change', $event)" />
    <label :for="id ?? generatedId" class="file-picker" :class="{ 'is-disabled': disabled }"><Upload :size="dropzone ? 30 : 16" aria-hidden="true" /><strong>{{ label }}</strong><slot /></label>
  </div>
</template>

<style scoped src="./AppFileInput.css"></style>
