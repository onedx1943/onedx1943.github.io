<script setup lang="ts">
import { computed, ref } from 'vue'
import AppSlider from './AppSlider.vue'

const props = defineProps<{
  label: string
  modelValue: number
  min: number
  max: number
  step: number
  tickStep: number
  labelStep: number
  format: (value: number) => string
  autofocus?: boolean
}>()
const emit = defineEmits<{ commit: [value: number] }>()
const preview = ref<number>()
const value = computed(() => preview.value ?? props.modelValue)
const ticks = computed(() => {
  const count = Math.round((props.max - props.min) / props.tickStep)
  const interval = Math.round(props.labelStep / props.tickStep)
  return Array.from({ length: count + 1 }, (_, i) => ({
    position: i / count,
    label: i === count || i % interval === 0 ? props.format(props.min + i * props.tickStep) : '',
  }))
})
const position = computed(() => (value.value - props.min) / (props.max - props.min))
let touchDrag = false

function begin() {
  touchDrag = false
  preview.value = props.modelValue
}

// 拖动时只预览，松手后应用一次。键盘每次按键直接生效。
function update(next: number) {
  if (preview.value === undefined) {
    emit('commit', next)
    return
  }
  // 快速滑过多档时只反馈本次值变化，不排队补振。
  if (touchDrag && next !== preview.value) navigator.vibrate?.(6)
  preview.value = next
}

function finish() {
  if (preview.value !== undefined) emit('commit', preview.value)
  preview.value = undefined
}
</script>

<template>
  <div class="step-picker">
    <div v-if="$slots.default" class="step-caption"><slot :value="value" /></div>
    <div class="step-rail" @pointerdown.capture="begin" @pointermove.capture="touchDrag = $event.pointerType === 'touch'"
      @pointerup="finish" @pointercancel="preview = undefined">
      <AppSlider :model-value="value" :min="min" :max="max" :step="step" thumb-alignment="overflow"
        :aria-label="label" :aria-valuetext="format(value)" :autofocus="autofocus" @update:model-value="update">
        <template #track>
          <span class="step-ticks" aria-hidden="true">
            <span v-for="tick in ticks" :key="tick.position" :style="{ left: tick.position * 100 + '%' }"
              :class="{ 'is-near': Math.abs(tick.position - position) < .15, 'is-covered': Math.abs(tick.position - position) < .105 }">{{ tick.label }}</span>
          </span>
        </template>
        <template #thumb>{{ format(value) }}</template>
      </AppSlider>
    </div>
  </div>
</template>

<style scoped src="./AppStepSlider.css"></style>
