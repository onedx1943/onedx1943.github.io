<script setup lang="ts">
import { useAttrs, type StyleValue } from 'vue'
import { Check } from '@lucide/vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ modelValue: boolean; disabled?: boolean; invalid?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const attrs = useAttrs()

function inputAttrs() {
  const forwarded = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'))
  if (props.invalid) forwarded['aria-invalid'] = true
  return forwarded
}

function update(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).checked)
}
</script>

<template>
  <label class="app-checkbox" :class="[attrs.class, { 'is-disabled': disabled, 'is-invalid': invalid }]" :style="attrs.style as StyleValue">
    <span class="checkbox-control">
      <input v-bind="inputAttrs()" type="checkbox" :checked="modelValue" :disabled="disabled" @change="update" />
      <span class="checkbox-mark" aria-hidden="true"><Check :size="12" :stroke-width="3" /></span>
    </span>
    <span v-if="$slots.default" class="checkbox-label"><slot /></span>
  </label>
</template>

<style scoped src="./AppCheckbox.css"></style>
