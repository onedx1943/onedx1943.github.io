<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import pine from '../../assets/ink-pine.webp'
import bambooCover from '../../assets/ink-bamboo.webp'

const props = defineProps<{ src?: string; bamboo?: boolean }>()
const failed = ref(false)
const source = computed(() => props.src && !failed.value ? props.src : props.bamboo ? bambooCover : pine)
watch(() => props.src, () => { failed.value = false })
</script>

<template>
  <img class="music-artwork" :class="{ fallback: !src || failed }" :src="source" alt="" @error="failed = true" />
</template>

<style scoped src="./MusicArtwork.css"></style>
