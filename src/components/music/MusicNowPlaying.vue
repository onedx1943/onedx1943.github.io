<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Settings } from '@lucide/vue'
import IconButton from '../common/IconButton.vue'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import MusicArtwork from './MusicArtwork.vue'
import MusicCollectDialog from './MusicCollectDialog.vue'
import MusicCollectButton from './MusicCollectButton.vue'
import MusicLyrics from './MusicLyrics.vue'
import type { MusicTrack } from '../../types/music'

const emit = defineEmits<{ close: [] }>()
const { track } = useMusicPlayer()
const { activePanel, togglePanel } = usePlayerPanel()
const trackInfo = computed(() => getMusicDisplayInfo(track.value ?? ''))
const collecting = ref<MusicTrack | null>(null)
</script>

<template>
  <section id="music-now-playing" class="music-now-playing" tabindex="-1" aria-label="正在播放">
    <header class="now-playing-heading">
      <IconButton class="now-playing-close" label="收起播放器" @click="emit('close')"><ChevronDown :size="23" aria-hidden="true" /></IconButton>
      <div class="now-playing-heading-title">正在播放</div>
      <IconButton plain label="音乐设置" :aria-expanded="activePanel === 'music-settings'" aria-controls="player-panel" @click="togglePanel('music-settings')">
        <Settings :size="23" aria-hidden="true" />
      </IconButton>
    </header>
    <div v-if="track" class="now-playing-content">
      <div class="now-playing-album">
        <MusicArtwork :src="track.artwork" class="now-playing-cover" aria-hidden="true" />
        <div class="now-playing-info">
          <h1 :title="trackInfo.title">{{ trackInfo.title }}</h1>
          <p v-if="trackInfo.artist || trackInfo.album" class="now-playing-artist">
            {{ [trackInfo.artist, trackInfo.album].filter(Boolean).join(' · ') }}
          </p>
          <MusicCollectButton class="now-playing-collect" :track="track" @click="collecting = { ...track }" />
        </div>
      </div>
      <MusicLyrics class="now-playing-lyrics" />
    </div>
    <p v-else class="now-playing-empty">暂无正在播放的歌曲</p>
    <MusicCollectDialog :open="collecting !== null" :track="collecting" @close="collecting = null" />
  </section>
</template>

<style scoped src="./MusicNowPlaying.css"></style>
