<script setup lang="ts">
import { computed, ref, useAttrs, type StyleValue } from 'vue'
import { Minus, Plus } from '@lucide/vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  modelValue: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  invalid?: boolean
}>(), { step: 1 })
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const attrs = useAttrs()
const input = ref<HTMLInputElement | null>(null)
const editing = ref(false)
const displayValue = computed(() => {
  if (Number.isNaN(props.modelValue)) return ''
  if (!editing.value && props.step === 0.1 && Number.isInteger(props.modelValue)) return props.modelValue.toFixed(1)
  return props.modelValue
})

function inputAttrs() {
  const forwarded = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'))
  if (props.invalid) forwarded['aria-invalid'] = true
  return forwarded
}

function update(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).valueAsNumber)
}

function adjust(direction: 1 | -1) {
  const control = input.value
  if (!control || control.disabled || control.readOnly) return
  // 使用原生步进，遵循上下限及小数步长，避免浮点累加误差。
  if (direction === 1) control.stepUp()
  else control.stepDown()
  control.dispatchEvent(new Event('input', { bubbles: true }))
}

defineExpose({ focus: (options?: FocusOptions) => input.value?.focus(options) })
</script>

<template>
  <div class="app-number-input" :class="[attrs.class, { 'is-disabled': disabled, 'is-invalid': invalid }]" :style="attrs.style as StyleValue">
    <button type="button" class="number-step" aria-label="减小数值" :disabled="disabled || (min !== undefined && modelValue <= min)" @click="adjust(-1)"><Minus :size="18" aria-hidden="true" /></button>
    <input ref="input" v-bind="inputAttrs()" type="number" :value="displayValue" :min="min" :max="max" :step="step" :disabled="disabled" @focus="editing = true" @blur="editing = false" @input="update" />
    <button type="button" class="number-step" aria-label="增大数值" :disabled="disabled || (max !== undefined && modelValue >= max)" @click="adjust(1)"><Plus :size="18" aria-hidden="true" /></button>
  </div>
</template>

<style scoped src="./AppNumberInput.css"></style>
