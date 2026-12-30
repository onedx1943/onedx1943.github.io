<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{ value: number; precision?: number }>()
const text = computed(() => props.value.toFixed(props.precision ?? 0))
const descending = ref(false)
watch(() => props.value, (value, previous) => { descending.value = value < previous })
</script>

<template>
  <span class="animated-number" :class="{ descending }">
    <span class="number-label">{{ text }}</span>
    <span v-for="(digit, index) in text" :key="text.length - index - (precision ? precision + 1 : 0)" class="number-place" aria-hidden="true">
      <Transition name="digit"><span :key="digit">{{ digit }}</span></Transition>
    </span>
  </span>
</template>

<style scoped src="./AppAnimatedNumber.css"></style>
