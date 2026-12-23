<script setup lang="ts">
defineProps<{ label: string; plain?: boolean }>()
</script>

<template>
  <button type="button" class="icon-button" :class="{ 'glass-surface': !plain }" :aria-label="label" :title="label">
    <slot />
  </button>
</template>

<style scoped src="./IconButton.css"></style>
