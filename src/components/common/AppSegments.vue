<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  label: string
  index: number
  count: number
  columns?: number
  navigation?: boolean
}>()
const columns = computed(() => props.columns ?? props.count)
</script>

<template>
  <component :is="navigation ? 'nav' : 'div'" class="app-segments" :class="{ 'segment-options': !navigation }"
    :role="navigation ? undefined : 'group'" :aria-label="label"
    :style="{ '--columns': columns, '--rows': Math.ceil(count / columns) }">
    <span v-if="index >= 0" class="segment-indicator" aria-hidden="true"
      :style="{ transform: `translate(${index % columns * 100}%, ${Math.floor(index / columns) * 100}%)` }" />
    <slot />
  </component>
</template>

<style scoped src="./AppSegments.css"></style>
