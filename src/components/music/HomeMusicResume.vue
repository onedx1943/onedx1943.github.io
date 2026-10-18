<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Headphones, Pause, Play } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import MusicArtwork from './MusicArtwork.vue'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ track?: MusicTrack; playing: boolean; loading: boolean; error?: string }>()
defineEmits<{ play: [track: MusicTrack] }>()
const info = computed(() => props.track ? getMusicDisplayInfo(props.track) : null)
const metadata = computed(() => [info.value?.artist, info.value?.album].filter(Boolean).join(' · '))
</script>

<template>
  <section class="home-music-resume" aria-label="继续听" :aria-busy="loading">
    <MusicArtwork v-if="track" class="home-music-art" :src="track.artwork" />
    <span v-else class="home-music-placeholder"><Headphones :size="24" :stroke-width="1.5" aria-hidden="true" /></span>
    <div class="home-music-copy">
      <p class="home-music-label">{{ playing ? '正在播放' : track ? '刚刚在听' : '继续听' }}</p>
      <h2 :title="info?.title">{{ info?.title || (loading ? '正在读取播放记录…' : '暂无播放记录') }}</h2>
      <p v-if="metadata" class="home-music-meta" :title="metadata">{{ metadata }}</p>
      <p v-if="error" class="home-music-error" role="status">{{ error }}</p>
    </div>
    <button v-if="track" class="home-music-play" type="button" :disabled="loading" :aria-label="`${playing ? '暂停' : '继续播放'} ${info?.title}`" :title="playing ? '暂停' : '继续播放'" @click="$emit('play', track)">
      <Pause v-if="playing" :size="17" fill="currentColor" aria-hidden="true" /><Play v-else :size="17" fill="currentColor" aria-hidden="true" />
    </button>
    <RouterLink v-else class="home-music-open" :to="{ name: 'music' }">打开音乐<ArrowRight :size="14" aria-hidden="true" /></RouterLink>
  </section>
</template>

<style scoped src="./HomeMusicResume.css"></style>
