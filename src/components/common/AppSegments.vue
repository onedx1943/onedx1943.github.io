<script setup lang="ts">
defineProps<{
  label: string
  index: number
  count: number
  navigation?: boolean
}>()
</script>

<template>
  <component :is="navigation ? 'nav' : 'div'" class="app-segments" :class="{ 'segment-options': !navigation }"
    :role="navigation ? undefined : 'group'" :aria-label="label"
    :style="{ '--columns': count }">
    <span v-if="index >= 0" class="segment-indicator" aria-hidden="true"
      :style="{ transform: `translateX(${index * 100}%)` }" />
    <slot />
  </component>
</template>

<style scoped src="./AppSegments.css"></style>
