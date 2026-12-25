<script setup lang="ts">
import { CircleCheck, Download, Trash2, X } from '@lucide/vue'
import AppActionMenu from '../common/AppActionMenu.vue'
import MusicVirtualList from './MusicVirtualList.vue'
import MusicTrackRow from './MusicTrackRow.vue'
import MusicCollectButton from './MusicCollectButton.vue'
import { useMusicDownloads } from '../../composables/useMusicDownloads'
import type { MusicTrack } from '../../types/music'

defineProps<{ tracks: readonly MusicTrack[]; activeTrackId?: string; cachedTrackIds: ReadonlySet<string>; cacheView: boolean; filtered: boolean; playing: boolean; disabled: boolean }>()
defineEmits<{ play: [track: MusicTrack]; collect: [track: MusicTrack]; remove: [track: MusicTrack] }>()
const { downloading, errors, download, cancel } = useMusicDownloads()

function downloadStatus(id: string) {
  const progress = downloading.value[id]
  if (progress === 'saving') return '正在保存…'
  return progress == null ? '正在下载…' : `下载中 ${Math.round(progress * 100)}%`
}
</script>

<template>
  <MusicVirtualList v-slot="{ track, index }" class="music-tracks" page :tracks="tracks" :row-height="64" :label="cacheView ? '已缓存音乐' : '歌曲列表'">
    <MusicTrackRow :track="track" :position="filtered ? undefined : index + 1" :class="{ 'is-cache': cacheView }"
      :current="track.id === activeTrackId" :playing="playing" @play="$emit('play', track)">
      <template #details>
        <span class="music-track-size">{{ (track.size / 1024 / 1024).toFixed(2) }} MB</span>
        <span class="music-track-state">
          <span v-if="track.id in downloading" role="status">{{ downloadStatus(track.id) }}</span>
          <span v-else-if="errors[track.id]" class="track-failed">下载失败</span>
          <CircleCheck v-else-if="cachedTrackIds.has(track.id)" :size="16" role="img" aria-label="已缓存" />
        </span>
      </template>
      <template #default="{ title }">
        <AppActionMenu :label="`更多 ${title}`">
          <MusicCollectButton :track="track" show-label :disabled="disabled" @click="$emit('collect', track)" />
          <button v-if="downloading[track.id] === 'saving'" type="button" disabled>正在保存…</button>
          <button v-else-if="track.id in downloading" type="button" @click="cancel(track.id)"><X :size="16" aria-hidden="true" />取消下载</button>
          <button v-else-if="!cachedTrackIds.has(track.id)" type="button" :disabled="disabled" @click="download(track)">
            <Download :size="16" aria-hidden="true" />{{ errors[track.id] ? '重新下载' : '下载到本地' }}
          </button>
          <button v-else-if="!cacheView" type="button" disabled><CircleCheck :size="16" aria-hidden="true" />已缓存</button>
          <button type="button" class="track-remove" :disabled="disabled" @click="$emit('remove', track)">
            <Trash2 :size="16" aria-hidden="true" />{{ cacheView ? '移除音频缓存' : '从歌单移除' }}
          </button>
        </AppActionMenu>
      </template>
      <template #status>
        <div v-if="typeof downloading[track.id] === 'number'" class="music-track-progress" aria-hidden="true">
          <span :style="{ transform: 'scaleX(' + downloading[track.id] + ')' }" />
        </div>
        <p v-if="errors[track.id]" class="music-track-error" role="alert">{{ errors[track.id] }}</p>
      </template>
    </MusicTrackRow>
  </MusicVirtualList>
</template>

<style scoped src="./MusicTrackList.css"></style>
