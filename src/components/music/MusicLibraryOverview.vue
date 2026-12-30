<script setup lang="ts">
import { ChevronRight, Download, Music2 } from '@lucide/vue'
import EmptyState from '../common/EmptyState.vue'
import MusicArtwork from './MusicArtwork.vue'
import type { MusicPlaylist } from '../../types/music'

defineProps<{ playlists: readonly MusicPlaylist[] }>()
defineEmits<{ select: [id: string] }>()
</script>

<template>
  <section aria-label="我的歌单">
    <header class="music-overview-heading">
      <h2>我的歌单</h2>
      <button type="button" data-playlist-id="__cached__" @click="$emit('select', '__cached__')">
        <Download :size="19" aria-hidden="true" />已缓存<ChevronRight :size="17" aria-hidden="true" />
      </button>
    </header>
    <div v-if="playlists.length" class="music-overview-grid">
      <button v-for="playlist in playlists" :key="playlist.id" :data-playlist-id="playlist.id" type="button" class="playlist-card" @click="$emit('select', playlist.id)">
        <MusicArtwork class="playlist-card-cover" :bamboo="playlist.kind === 'github'" :src="playlist.tracks.find(item => item.artwork)?.artwork" />
        <span class="playlist-card-title" :title="playlist.name">{{ playlist.name }}</span>
        <span class="playlist-card-meta">{{ playlist.kind === 'local' ? '本地' : 'GitHub' }} · {{ playlist.tracks.length }} 首</span>
      </button>
    </div>
    <EmptyState v-else :icon="Music2" title="暂无歌单" description="点按右上角的加号，创建歌单或收藏 GitHub 歌单。" />
  </section>
</template>

<style scoped src="./MusicLibraryOverview.css"></style>
