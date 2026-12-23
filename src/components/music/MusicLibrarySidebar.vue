<script setup lang="ts">
import { computed } from 'vue'
import { CircleArrowDown, Download, Music2, Plus } from '@lucide/vue'
import MusicArtwork from './MusicArtwork.vue'
import type { MusicPlaylist } from '../../types/music'

const props = defineProps<{ playlists: readonly MusicPlaylist[]; selectedId: string; cachedCount: number; cachedBytes: number; disabled: boolean }>()
defineEmits<{ select: [id: string]; create: [kind: 'local' | 'github'] }>()
const groups = computed(() => [
  { kind: 'local' as const, title: '本地歌单', addLabel: '创建歌单', lists: props.playlists.filter((item) => item.kind === 'local') },
  { kind: 'github' as const, title: 'GitHub 歌单', addLabel: '收藏 GitHub 歌单', lists: props.playlists.filter((item) => item.kind === 'github') },
])
</script>

<template>
  <aside class="music-library-sidebar" aria-label="音乐歌单">
    <div class="library-shortcuts">
      <h2 class="library-heading">资料库</h2>
      <button type="button" class="playlist-choice" :class="{ selected: selectedId === '' }" :aria-current="selectedId === '' ? 'true' : undefined" @click="$emit('select', '')">
        <Music2 :size="19" aria-hidden="true" /><span>歌单总览</span><small>{{ playlists.length }}</small>
      </button>
      <button type="button" class="playlist-choice" :class="{ selected: selectedId === '__cached__' }" :aria-current="selectedId === '__cached__' ? 'true' : undefined" @click="$emit('select', '__cached__')">
        <CircleArrowDown :size="19" aria-hidden="true" /><span>已缓存</span><small>{{ cachedCount }}</small>
      </button>
    </div>
    <section v-for="group in groups" :key="group.kind" class="playlist-group">
      <div class="playlist-group-heading">
        <h2>{{ group.title }}</h2>
        <button type="button" :aria-label="group.addLabel" :title="group.addLabel" :disabled="disabled" @click="$emit('create', group.kind)"><Plus :size="17" aria-hidden="true" /></button>
      </div>
      <button v-for="playlist in group.lists" :key="playlist.id" type="button" class="playlist-choice" :class="{ selected: selectedId === playlist.id }" :aria-current="selectedId === playlist.id ? 'true' : undefined" @click="$emit('select', playlist.id)">
        <MusicArtwork class="playlist-choice-art" :bamboo="playlist.kind === 'github'" :src="playlist.tracks.find((item) => item.artwork)?.artwork" /><span :title="playlist.name">{{ playlist.name }}</span><small>{{ playlist.tracks.length }}</small>
      </button>
      <p v-if="!group.lists.length" class="playlist-group-empty">暂无歌单</p>
    </section>
    <div class="library-cache-summary"><div><span><Download :size="14" aria-hidden="true" />离线缓存</span><b>{{ (cachedBytes / 1024 / 1024).toFixed(1) }} MB</b></div></div>
  </aside>
</template>

<style scoped src="./MusicLibrarySidebar.css"></style>
