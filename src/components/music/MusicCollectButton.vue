<script setup lang="ts">
import { computed } from 'vue'
import { Heart } from '@lucide/vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ track: MusicTrack | null; disabled?: boolean; showLabel?: boolean }>()
defineEmits<{ click: [] }>()
const { collectedTrackIds, busy, loading } = useMusicLibrary()
const collected = computed(() => !!props.track && collectedTrackIds.value.has(props.track.id))
const action = computed(() => collected.value ? '取消收藏' : '收藏')
const label = computed(() => props.track ? `${action.value} ${getMusicDisplayInfo(props.track.title).title}` : action.value)
</script>

<template>
  <button class="music-collect-button" :class="{ 'is-collected': collected, 'has-label': showLabel }" type="button" :aria-label="label" :title="label" aria-haspopup="dialog" :disabled="disabled || !track || busy || loading" @click="$emit('click')">
    <Heart :size="20" :fill="collected ? 'currentColor' : 'none'" aria-hidden="true" /><span v-if="showLabel">{{ action }}</span>
  </button>
</template>

<style scoped src="./MusicCollectButton.css"></style>
