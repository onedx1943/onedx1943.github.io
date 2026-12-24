<script setup lang="ts">
import { Headphones } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'

defineProps<{ active: boolean }>()
const { state } = useSpeechPlayer()
</script>

<template>
  <Headphones v-if="!active" aria-hidden="true" />
  <svg v-else width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3 16v-4a9 9 0 1 1 18 0v4" fill="none" stroke="currentColor" stroke-width="2.15" />
    <rect x="1.93" y="12.9" width="6.95" height="9.1" rx="2.55" /><rect x="15.12" y="12.9" width="6.95" height="9.1" rx="2.55" />
    <path v-if="state === 'playing'" d="M9 9.4v1.3m3-3.3v5.3m3-3.3v1.3" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" />
  </svg>
</template>
