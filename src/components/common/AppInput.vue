<script setup lang="ts">
import { ref, useAttrs, type StyleValue } from 'vue'
import { Search, X } from '@lucide/vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  modelValue: string
  type?: 'text' | 'password' | 'url' | 'search'
  wrapUrl?: boolean
  disabled?: boolean
  invalid?: boolean
}>(), { type: 'text' })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const attrs = useAttrs()
const input = ref<HTMLInputElement | HTMLTextAreaElement | null>(null)

function inputAttrs() {
  const forwarded = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'))
  if (props.invalid) forwarded['aria-invalid'] = true
  return forwarded
}

function update(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement | HTMLTextAreaElement).value)
}

// 长地址允许折行显示，回车仍按单行地址栏的方式提交。
function submitUrl(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  input.value?.form?.requestSubmit()
}

function clear() {
  const control = input.value
  if (!control || control.disabled || control.readOnly) return
  control.value = ''
  control.dispatchEvent(new Event('input', { bubbles: true }))
  control.focus()
}

defineExpose({ focus: (options?: FocusOptions) => input.value?.focus(options) })
</script>

<template>
  <div class="app-input" :class="[attrs.class, { 'is-search': type === 'search', 'is-disabled': disabled, 'is-invalid': invalid }]" :style="attrs.style as StyleValue">
    <Search v-if="type === 'search'" :size="16" aria-hidden="true" />
    <textarea v-if="type === 'url' && wrapUrl" ref="input" v-bind="inputAttrs()" rows="2" inputmode="url"
      autocapitalize="none" spellcheck="false" :value="modelValue" :disabled="disabled" @input="update" @keydown.enter="submitUrl"></textarea>
    <input v-else ref="input" v-bind="inputAttrs()" :type="type" :value="modelValue" :disabled="disabled" @input="update" />
    <button v-if="type === 'search' && modelValue && !disabled" type="button" class="input-clear" aria-label="清空搜索" title="清空搜索" @click="clear"><X :size="15" aria-hidden="true" /></button>
    <slot name="suffix" />
  </div>
</template>

<style scoped src="./AppInput.css"></style>
