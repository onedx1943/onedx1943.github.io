<script setup lang="ts">
import { computed } from 'vue'
import { Play } from '@lucide/vue'
import MusicArtwork from './MusicArtwork.vue'
import PlayingIndicator from './PlayingIndicator.vue'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ track: MusicTrack; current: boolean; playing: boolean; resume?: boolean }>()
defineEmits<{ play: [] }>()
const info = computed(() => getMusicDisplayInfo(props.track))
const action = computed(() => props.current && props.playing ? '暂停' : props.resume ? '继续播放' : '播放')
</script>

<template>
  <li class="music-row">
    <div class="music-row-main">
      <button type="button" class="music-row-play" :aria-label="`${action} ${info.title}`"
        :aria-current="current ? 'true' : undefined" :title="track.fileName" @click="$emit('play')">
        <MusicArtwork class="music-row-art" :src="track.artwork" />
        <span class="music-row-copy">
          <span class="music-row-title">{{ info.title }}</span>
          <span v-if="info.artist" class="music-row-artist">{{ info.artist }}</span>
        </span>
        <slot name="details" />
        <PlayingIndicator v-if="current && playing" class="music-row-playing" />
        <Play v-else-if="resume || current" :size="18" aria-hidden="true" />
      </button>
      <slot :title="info.title" />
    </div>
    <slot name="status" />
  </li>
</template>

<style scoped src="./MusicTrackRow.css"></style>
