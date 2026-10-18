<script setup lang="ts">
import { computed, useId } from 'vue'
import { ArrowRight, Headphones, Pause, Play } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import MusicArtwork from './MusicArtwork.vue'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ tracks: readonly MusicTrack[]; activeTrackId?: string; playing: boolean; error?: string }>()
defineEmits<{ play: [track: MusicTrack] }>()
const headingId = useId()
const entries = computed(() => props.tracks.slice(0, 3).map(track => ({ track, info: getMusicDisplayInfo(track) })))
</script>

<template>
  <section class="recent-music" :aria-labelledby="headingId">
    <div class="recent-music-heading">
      <p class="recent-music-label">最近在听</p>
      <h2 :id="headingId">继续喜欢的声音</h2>
      <RouterLink :to="{ name: 'music' }">打开音乐<ArrowRight :size="15" aria-hidden="true" /></RouterLink>
    </div>
    <div class="recent-music-content">
      <p v-if="error" class="recent-music-error" role="status">{{ error }}</p>
      <ol v-if="entries.length" class="recent-music-list">
        <li v-for="({ track, info }, index) in entries" :key="track.id">
          <button class="recent-music-track" :class="{ 'is-current': track.id === activeTrackId }" type="button" :aria-current="track.id === activeTrackId ? 'true' : undefined" :aria-label="`${track.id === activeTrackId && playing ? '暂停' : '播放'} ${info.title}`" @click="$emit('play', track)">
            <span class="recent-music-number" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
            <MusicArtwork class="recent-music-track-art" :src="track.artwork" />
            <span class="recent-music-track-copy"><span class="recent-music-title" :title="info.title">{{ info.title }}</span><span v-if="info.artist || info.album" class="recent-music-meta" :title="[info.artist, info.album].filter(Boolean).join(' · ')">{{ [info.artist, info.album].filter(Boolean).join(' · ') }}</span></span>
            <span class="recent-music-control" aria-hidden="true"><Pause v-if="track.id === activeTrackId && playing" :size="15" fill="currentColor" /><Play v-else :size="15" fill="currentColor" /></span>
          </button>
        </li>
      </ol>
      <div v-else class="recent-music-empty"><Headphones :size="25" :stroke-width="1.5" aria-hidden="true" /><p>暂无播放记录，听过的歌曲会显示在这里。</p></div>
    </div>
    <MusicArtwork v-if="entries[0]" class="recent-music-cover" :src="entries[0].track.artwork" />
  </section>
</template>

<style scoped src="./RecentMusic.css"></style>
