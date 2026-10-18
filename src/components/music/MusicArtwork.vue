<script setup lang="ts">
import artwork from '../../assets/music-cover-art.png'
import { computed, ref, watch } from 'vue'

const props = defineProps<{ src?: string }>()
const failed = ref(false)
const source = computed(() => props.src && !failed.value ? props.src : artwork)
watch(() => props.src, () => { failed.value = false })
</script>

<template>
  <img class="music-artwork" :src="source" alt="" @error="failed = true" />
</template>

<style scoped src="./MusicArtwork.css"></style>
