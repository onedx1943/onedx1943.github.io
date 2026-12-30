<script setup lang="ts">
import { Headphones } from '@lucide/vue'
import PlayingIndicator from '../music/PlayingIndicator.vue'

defineProps<{ active: boolean; playing: boolean }>()
</script>

<template>
  <span class="reader-listening-icon" aria-hidden="true">
    <Headphones v-if="!active" />
    <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 16v-4a9 9 0 1 1 18 0v4" fill="none" stroke="currentColor" stroke-width="2.15" />
      <rect x="1.93" y="12.9" width="6.95" height="9.1" rx="2.55" /><rect x="15.12" y="12.9" width="6.95" height="9.1" rx="2.55" />
    </svg>
    <PlayingIndicator v-if="playing" />
  </span>
</template>

<style scoped src="./ReaderListeningIcon.css"></style>
