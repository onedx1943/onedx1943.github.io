<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon: Component; title: string; description: string }>()
</script>

<template>
  <div class="empty-state">
    <div class="empty-state-icon"><component :is="icon" :size="28" :stroke-width="1.5" aria-hidden="true" /></div>
    <h2>{{ title }}</h2>
    <p>{{ description }}</p>
    <div v-if="$slots.default" class="empty-state-actions"><slot /></div>
  </div>
</template>

<style scoped src="./EmptyState.css"></style>
