<script setup lang="ts">
import MusicTrackRow from './MusicTrackRow.vue'
import type { MusicTrack } from '../../types/music'

defineProps<{ tracks: readonly MusicTrack[]; activeTrackId?: string; playing: boolean; error?: string }>()
defineEmits<{ play: [track: MusicTrack] }>()
</script>

<template>
  <section class="recent-music" aria-label="最近播放">
    <h2>最近播放</h2>
    <p v-if="error" class="recent-music-error" role="status">{{ error }}</p>
    <TransitionGroup v-if="tracks.length" tag="ol" name="recent">
      <MusicTrackRow v-for="track in tracks" :key="track.id" :track="track" :current="track.id === activeTrackId"
        :playing="playing" resume @play="$emit('play', track)" />
    </TransitionGroup>
    <p v-else-if="!error" class="recent-music-empty">暂无播放记录</p>
  </section>
</template>

<style scoped src="./RecentMusic.css"></style>
