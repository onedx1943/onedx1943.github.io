<script setup lang="ts">
defineProps<{ kind: 'book' | 'read' }>()
</script>

<template>
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path fill="currentColor" d="M5.5 1.4 19 .9l4 .5 10.8-.3 3.7 1.1 1.4 4.1-.5 10.4.7 6.1-.6 9.8-1.3 4.3-3.1 1.2-12.7.9-8.8-.6-7.6.4-3.5-1.6L1 33l.4-10.7L.8 18l.7-4.9-.3-7.7L2.5 2Z" />
    <g fill="none" stroke="var(--paper-bright)" stroke-linecap="round" stroke-linejoin="round">
      <path v-if="kind === 'read'" transform="translate(2.5 2.5) scale(.875)" stroke-width="2.8"
        d="M6.6 11.6 6.5 33.7M6.4 5.8l3.2 2.4M14 6.3H33.4L33.2 33.4H30M15.6 11.55l1.8 2.6M24.4 11.2 22.6 14M12.9 16.8H26.9V23.9H12.8ZM17 24.8C17 28 15.9 30.5 11.6 32.1M22.5 24.4l.1 5.2q.1 1.9 2.2 1.9h2.4" />
      <path v-else stroke-width="2.4"
        d="M8.3 6.5H31v9.3H8.2M5.4 11.1h29.3M19.5 3.5v16.9M5.7 20.4h28.4M8.2 24.4h23.5v10.3H8.2ZM8.6 29.5h22.8" />
    </g>
  </svg>
</template>
