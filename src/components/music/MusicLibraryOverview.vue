<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight, Download, Music2, Play } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import EmptyState from '../common/EmptyState.vue'
import MusicArtwork from './MusicArtwork.vue'
import type { MusicPlaylist } from '../../types/music'

const props = defineProps<{ playlists: readonly MusicPlaylist[]; cachedCount: number; cachedBytes: number }>()
defineEmits<{ select: [id: string] }>()
const trackCount = computed(() => props.playlists.reduce((total, playlist) => total + playlist.tracks.length, 0))
</script>

<template>
  <section v-if="playlists.length || cachedCount" class="music-overview" aria-label="全部歌单">
    <header class="music-overview-heading"><div><p>全部歌单</p><h2><span class="overview-desktop-title">按心情，或者按夜晚</span><span class="overview-mobile-title">歌单</span></h2></div><span>{{ playlists.length }} 个歌单 · {{ trackCount }} 首</span></header>
    <div class="music-overview-grid">
      <button v-for="playlist in playlists" :key="playlist.id" type="button" class="playlist-card" @click="$emit('select', playlist.id)">
        <span class="playlist-card-art"><MusicArtwork class="playlist-card-cover" :src="playlist.tracks.find((item) => item.artwork)?.artwork" /><span class="playlist-card-badge">{{ playlist.kind === 'local' ? '本地' : 'GitHub' }}</span><span class="playlist-card-play" aria-hidden="true"><Play :size="17" fill="currentColor" /></span></span>
        <span class="playlist-card-copy"><span class="playlist-card-title">{{ playlist.name }}</span><span class="playlist-card-meta">{{ playlist.tracks.length }} 首 · {{ playlist.kind === 'local' ? '创建的歌单' : '收藏的歌单' }}</span></span>
      </button>
      <button type="button" class="playlist-card playlist-card-cache" @click="$emit('select', '__cached__')">
        <span class="playlist-cache-art"><Download :size="44" aria-hidden="true" /><span class="playlist-card-play" aria-hidden="true"><Play :size="17" fill="currentColor" /></span></span>
        <span class="playlist-card-copy"><span class="playlist-card-title">已缓存音乐</span><span class="playlist-card-meta">{{ cachedCount }} 首 · {{ (cachedBytes / 1024 / 1024).toFixed(1) }} MB · 离线可听</span></span>
      </button>
    </div>
    <div class="music-library-note"><p>歌单保存在本地。收藏的 GitHub 歌单首次打开时加载，后续可手动同步。</p><RouterLink :to="{ name: 'settings', hash: '#settings-cache' }">管理缓存<ArrowUpRight :size="14" aria-hidden="true" /></RouterLink></div>
    <div class="music-library-summary"><span><b>{{ playlists.length }}</b>个歌单</span><span><b>{{ trackCount }}</b>首歌曲</span><span><b>{{ cachedCount }}</b>首离线</span><span><b>{{ (cachedBytes / 1024 / 1024).toFixed(1) }}</b>MB 缓存</span><svg viewBox="0 0 480 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 17h22l10-9 10 16 14-23 15 25 12-16 11 7h17l12-12 14 20 14-24 15 22 12-12 10 6h20l12-18 16 26 14-25 15 24 11-11 10 7h30l13-15 12 18 13-22 15 25 11-12 10 6h32l11-15 12 19 14-23 14 23 10-10 13 6h42l12-12 12 17 9-12" /></svg></div>
  </section>
  <div v-else class="music-overview-empty"><EmptyState :icon="Music2" title="收藏一些喜欢的声音" description="创建歌单，或收藏 GitHub 歌单开始聆听。" /></div>
</template>

<style scoped src="./MusicLibraryOverview.css"></style>
