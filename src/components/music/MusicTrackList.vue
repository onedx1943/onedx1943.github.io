<script setup lang="ts">
import { CircleCheck, Download, Trash2, X } from '@lucide/vue'
import AppActionMenu from '../common/AppActionMenu.vue'
import MusicTrackRow from './MusicTrackRow.vue'
import MusicCollectButton from './MusicCollectButton.vue'
import { useMusicDownloads } from '../../composables/useMusicDownloads'
import type { MusicTrack } from '../../types/music'

defineProps<{ tracks: readonly MusicTrack[]; activeTrackId?: string; cachedTrackIds: readonly string[]; cacheView: boolean; playing: boolean; disabled: boolean }>()
defineEmits<{ play: [track: MusicTrack]; collect: [track: MusicTrack]; remove: [track: MusicTrack] }>()
const { downloading, errors, download, cancel } = useMusicDownloads()

function downloadStatus(id: string) {
  const progress = downloading.value[id]
  return progress == null ? '正在下载…' : `下载中 ${Math.round(progress * 100)}%`
}
</script>

<template>
  <ol class="music-tracks" aria-label="歌曲列表">
    <MusicTrackRow v-for="track in tracks" :key="track.id" :track="track"
      :current="track.id === activeTrackId" :playing="playing" @play="$emit('play', track)">
      <template #details>
        <span class="music-track-size">{{ (track.size / 1024 / 1024).toFixed(2) }} MB</span>
      </template>
      <template #default="{ title }">
        <AppActionMenu :label="`更多 ${title}`">
          <MusicCollectButton :track="track" show-label :disabled="disabled" @click="$emit('collect', track)" />
          <button v-if="track.id in downloading" type="button" @click="cancel(track.id)"><X :size="16" aria-hidden="true" />取消下载</button>
          <button v-else-if="!cachedTrackIds.includes(track.id)" type="button" :disabled="disabled" @click="download(track)">
            <Download :size="16" aria-hidden="true" />{{ errors[track.id] ? '重新下载' : '下载到本地' }}
          </button>
          <button v-else-if="!cacheView" type="button" disabled><CircleCheck :size="16" aria-hidden="true" />已缓存</button>
          <button type="button" class="track-remove" :disabled="disabled" @click="$emit('remove', track)">
            <Trash2 :size="16" aria-hidden="true" />{{ cacheView ? '移除音频缓存' : '从歌单移除' }}
          </button>
        </AppActionMenu>
      </template>
      <template #status>
        <p v-if="track.id in downloading" class="music-track-progress" role="status">{{ downloadStatus(track.id) }}</p>
        <p v-if="errors[track.id]" class="music-track-error" role="alert">{{ errors[track.id] }}</p>
      </template>
    </MusicTrackRow>
  </ol>
</template>

<style scoped src="./MusicTrackList.css"></style>
