<script setup lang="ts">
import { computed, useAttrs, type StyleValue } from 'vue'
import { SliderRoot, SliderTrack, SliderRange, SliderThumb } from 'reka-ui'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ modelValue: number; min?: number; max?: number; step?: number; disabled?: boolean; id?: string; thumbAlignment?: 'contain' | 'overflow' }>(), { min: 0, max: 100, step: 1 })
const emit = defineEmits<{ 'update:modelValue': [value: number]; commit: [value: number] }>()
const attrs = useAttrs()
const thumbAttrs = () => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'))
const effectiveMax = computed(() => props.max > props.min ? props.max : props.min + props.step)
const value = computed(() => [Math.max(props.min, Math.min(effectiveMax.value, props.modelValue))])
function update(values: number[] | undefined) { if (values?.[0] !== undefined) emit('update:modelValue', values[0]) }
function commit(values: number[]) { if (values[0] !== undefined) emit('commit', values[0]) }
</script>

<template>
  <SliderRoot class="app-slider" :class="attrs.class" :style="attrs.style as StyleValue" :model-value="value" :min="min" :max="effectiveMax" :step="step" :thumb-alignment="thumbAlignment" :disabled="disabled || max <= min" @update:model-value="update" @value-commit="commit">
    <slot name="track"><SliderTrack class="app-slider-track"><SliderRange class="app-slider-range" /></SliderTrack></slot>
    <SliderThumb v-bind="thumbAttrs()" :id="id" class="app-slider-thumb"><slot name="thumb" /></SliderThumb>
  </SliderRoot>
</template>

<style scoped src="./AppSlider.css"></style>
