<script setup lang="ts">
import { computed } from 'vue'
import { Download, Pause, Play, Trash2, X } from '@lucide/vue'
import AppActionMenu from '../common/AppActionMenu.vue'
import MusicArtwork from './MusicArtwork.vue'
import MusicCollectButton from './MusicCollectButton.vue'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import { useMusicDownloads } from '../../composables/useMusicDownloads'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ tracks: readonly MusicTrack[]; activeTrackId?: string; cachedTrackIds: readonly string[]; cacheView: boolean; playing: boolean; disabled: boolean }>()
defineEmits<{ play: [track: MusicTrack]; collect: [track: MusicTrack]; remove: [track: MusicTrack] }>()
const { downloading, errors, download, cancel } = useMusicDownloads()
const displayTracks = computed(() => props.tracks.map((track) => ({ track, ...getMusicDisplayInfo(track) })))

function downloadStatus(id: string) {
  const progress = downloading.value[id]
  return progress == null ? '正在下载…' : `下载中 ${Math.round(progress * 100)}%`
}
</script>

<template>
  <ol class="music-tracks" aria-label="歌曲列表">
    <li v-for="(item, index) in displayTracks" :key="item.track.id" class="music-track" :class="{ active: item.track.id === activeTrackId, 'has-artist': !!item.artist }">
      <button type="button" class="music-track-cover" :aria-label="`${item.track.id === activeTrackId && playing ? '暂停' : '播放'} ${item.title}`" @click="$emit('play', item.track)">
        <MusicArtwork class="track-artwork" :class="item.track.artwork ? 'track-artwork-original' : `artwork-crop-${index % 4}`" :src="item.track.artwork" />
        <span class="track-cover-control"><Pause v-if="item.track.id === activeTrackId && playing" :size="19" fill="currentColor" aria-hidden="true" /><Play v-else :size="19" fill="currentColor" aria-hidden="true" /></span>
      </button>
      <div class="music-track-copy">
        <button type="button" class="music-track-title" :title="item.track.fileName" :aria-label="`${item.track.id === activeTrackId && playing ? '暂停' : '播放'} ${item.title}`" @click="$emit('play', item.track)">{{ item.title }}</button>
        <span class="music-track-details"><span class="music-track-mobile-size">{{ (item.track.size / 1024 / 1024).toFixed(2) }} MB</span><span v-if="cachedTrackIds.includes(item.track.id)" class="music-track-cache">已缓存</span><span v-if="item.track.id in downloading" role="status">{{ downloadStatus(item.track.id) }}</span></span>
        <span v-if="errors[item.track.id]" class="music-track-error" role="alert">{{ errors[item.track.id] }}</span>
      </div>
      <span v-if="item.artist" class="music-track-artist" :title="item.artist">{{ item.artist }}</span>
      <span class="music-track-size">{{ (item.track.size / 1024 / 1024).toFixed(2) }} MB</span>
      <div class="music-track-actions">
        <MusicCollectButton :track="item.track" :disabled="disabled" @click="$emit('collect', item.track)" />
        <AppActionMenu :label="`更多 ${item.title}`">
          <button v-if="item.track.id in downloading" type="button" @click="cancel(item.track.id)"><X :size="16" aria-hidden="true" />取消下载</button>
          <button v-else-if="!cachedTrackIds.includes(item.track.id)" type="button" :disabled="disabled" @click="download(item.track)"><Download :size="16" aria-hidden="true" />{{ errors[item.track.id] ? '重新下载' : '下载到本地缓存' }}</button>
          <button type="button" class="track-remove" :disabled="disabled" @click="$emit('remove', item.track)"><Trash2 :size="16" aria-hidden="true" />{{ cacheView ? '移除音频缓存' : '从歌单移除' }}</button>
        </AppActionMenu>
      </div>
    </li>
  </ol>
</template>

<style scoped src="./MusicTrackList.css"></style>
