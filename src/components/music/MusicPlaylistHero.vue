<script setup lang="ts">
import { Download, ListChecks, Play, RefreshCw, Trash2, X } from '@lucide/vue'
import AppActionMenu from '../common/AppActionMenu.vue'
import MusicArtwork from './MusicArtwork.vue'

defineProps<{ title: string; count: number; kind: 'local' | 'github' | 'cache'; syncing: boolean; busy: boolean; syncDisabled: boolean; artwork?: string }>()
defineEmits<{ play: []; sync: []; cancelSync: []; remove: []; batch: [] }>()
</script>

<template>
  <header class="playlist-hero" :class="`playlist-hero-${kind}`">
    <div class="playlist-cover-wrap"><div v-if="kind === 'cache'" class="playlist-cache-cover"><Download :size="58" aria-hidden="true" /></div><MusicArtwork v-else class="playlist-cover" :src="artwork" /><span class="playlist-cover-badge">{{ kind === 'cache' ? 'OFFLINE' : kind === 'github' ? 'GITHUB' : 'LOCAL' }}</span></div>
    <div class="playlist-info">
      <p class="playlist-kind">{{ kind === 'cache' ? '离线音乐 · OFFLINE' : kind === 'github' ? '收藏的歌单 · GITHUB PLAYLIST' : '我的歌单 · LOCAL PLAYLIST' }}</p>
      <h2 :title="title">{{ title }}</h2>
      <p class="playlist-count">{{ count }} 首歌曲</p>
      <div class="playlist-actions">
        <button type="button" class="button button-primary playlist-play" :disabled="!count" @click="$emit('play')"><Play :size="18" fill="currentColor" aria-hidden="true" />播放全部</button>
        <template v-if="kind === 'github'">
          <button v-if="syncing" type="button" class="button playlist-secondary" @click="$emit('cancelSync')"><X :size="18" aria-hidden="true" />取消同步</button>
          <button v-else type="button" class="button playlist-secondary" :disabled="syncDisabled" @click="$emit('sync')"><RefreshCw :size="19" aria-hidden="true" />同步歌单</button>
        </template>
        <button v-if="kind !== 'cache'" type="button" class="button playlist-secondary" :disabled="busy || syncing || !count" @click="$emit('batch')"><ListChecks :size="18" aria-hidden="true" />批量操作</button>
        <AppActionMenu v-if="kind !== 'cache'" label="更多歌单操作">
          <button type="button" class="playlist-remove" :disabled="busy || syncing" @click="$emit('remove')"><Trash2 :size="16" aria-hidden="true" />删除歌单</button>
        </AppActionMenu>
      </div>
    </div>
  </header>
</template>

<style scoped src="./MusicPlaylistHero.css"></style>
