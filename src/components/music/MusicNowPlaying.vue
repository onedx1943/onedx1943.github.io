<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import MusicArtwork from './MusicArtwork.vue'
import MusicCollectDialog from './MusicCollectDialog.vue'
import MusicCollectButton from './MusicCollectButton.vue'
import MusicLyrics from './MusicLyrics.vue'
import type { MusicTrack } from '../../types/music'

const emit = defineEmits<{ close: [] }>()
const { track } = useMusicPlayer()
const trackInfo = computed(() => getMusicDisplayInfo(track.value ?? ''))
const collecting = ref<MusicTrack | null>(null)
</script>

<template>
  <section id="music-now-playing" class="music-now-playing" tabindex="-1" aria-label="完整歌词">
    <header class="now-playing-heading">
      <div class="now-playing-heading-title">正在播放<span>NOW PLAYING</span></div>
      <button class="now-playing-close" type="button" @click="emit('close')"><ChevronDown :size="20" aria-hidden="true" />收起歌词</button>
    </header>
    <div v-if="track" class="now-playing-content">
      <div class="now-playing-album">
        <MusicArtwork :src="track.artwork" class="now-playing-cover" aria-hidden="true" />
        <div class="now-playing-info">
          <p class="now-playing-eyebrow">正在播放 · NOW PLAYING</p>
          <h1 :title="trackInfo.title">{{ trackInfo.title }}</h1>
          <p v-if="trackInfo.artist" class="now-playing-artist" :title="trackInfo.artist">{{ trackInfo.artist }}</p>
          <p v-if="trackInfo.album" class="now-playing-artist" :title="trackInfo.album">专辑：{{ trackInfo.album }}</p>
          <MusicCollectButton class="now-playing-collect" :track="track" show-label @click="collecting = { ...track }" />
        </div>
      </div>
      <MusicLyrics class="now-playing-lyrics" />
    </div>
    <p v-else class="now-playing-empty">暂无正在播放的歌曲</p>
    <MusicCollectDialog :open="collecting !== null" :track="collecting" @close="collecting = null" />
  </section>
</template>

<style scoped src="./MusicNowPlaying.css"></style>
