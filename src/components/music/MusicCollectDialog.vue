<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import AppDialog from '../common/AppDialog.vue'
import AppSelect from '../common/AppSelect.vue'
import MusicArtwork from './MusicArtwork.vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ open: boolean; track: MusicTrack | null }>()
const emit = defineEmits<{ close: [] }>()
const library = useMusicLibrary()
const localPlaylists = computed(() => library.playlists.value.filter((playlist) => playlist.kind === 'local'))
const playlistOptions = computed(() => localPlaylists.value.map((playlist) => ({
  value: playlist.id,
  label: `${playlist.name}${playlist.tracks.some((item) => item.id === props.track?.id) ? ' · 已收藏' : ''}`,
})))
const displayTrack = computed(() => props.track ? getMusicDisplayInfo(props.track.title) : null)
const selectedId = ref('')
const selectedPlaylist = computed(() => localPlaylists.value.find((playlist) => playlist.id === selectedId.value))
const collected = computed(() => selectedPlaylist.value?.tracks.some((item) => item.id === props.track?.id) ?? false)
const saving = ref(false)
const blocked = computed(() => saving.value || library.busy.value || library.loading.value)
const error = ref('')
const displayedError = computed(() => error.value || library.error.value)
const fieldId = useId()
let needsInitialSelection = false

function preferredPlaylistId() {
  const current = library.selectedPlaylist.value
  if (current?.kind === 'local') return current.id
  return localPlaylists.value.find((playlist) => playlist.tracks.some((item) => item.id === props.track?.id))?.id
    ?? localPlaylists.value[0]?.id ?? ''
}

function syncSelection() {
  if (!props.open) return
  if (needsInitialSelection && !library.loading.value && !library.busy.value) {
    selectedId.value = preferredPlaylistId()
    needsInitialSelection = false
  } else if (!selectedPlaylist.value) selectedId.value = preferredPlaylistId()
}

watch(() => props.open, (open) => {
  if (open) {
    error.value = ''
    needsInitialSelection = true
    selectedId.value = preferredPlaylistId()
    if (!library.busy.value && !library.loading.value) void library.load()
    syncSelection()
  }
}, { immediate: true })
watch([localPlaylists, library.loading, library.busy], syncSelection)

async function collect() {
  const target = props.track
  const playlist = selectedPlaylist.value
  if (!target || !playlist || blocked.value) return
  const removing = collected.value
  saving.value = true
  error.value = ''
  try {
    // 收藏只切换当前选择的自建歌单，不影响其他歌单和音频缓存。
    const success = removing
      ? await library.removeTrackFromPlaylist(playlist.id, target.id)
      : await library.addTrackToPlaylist(playlist.id, target)
    if (success) emit('close')
    else error.value = library.error.value || `${removing ? '取消收藏' : '收藏'}失败，请重试。`
  } finally { saving.value = false }
}
</script>

<template>
  <AppDialog :open="open" title="收藏到歌单" :busy="saving" @close="$emit('close')">
    <form class="collect-form" @submit.prevent="collect">
      <div class="collect-track" :title="track?.fileName"><MusicArtwork class="collect-track-art" :src="track?.artwork" /><div><p class="collect-track-title">{{ displayTrack?.title }}</p><p v-if="displayTrack?.artist" class="collect-track-artist">{{ displayTrack.artist }}</p></div></div>
      <p v-if="library.loading.value" class="collect-hint" role="status">正在读取歌单…</p>
      <template v-else-if="localPlaylists.length"><label class="field-label" :for="fieldId">选择创建的歌单</label><AppSelect :id="fieldId" v-model="selectedId" :options="playlistOptions" :disabled="blocked" /></template>
      <p v-else class="collect-hint">请先在音乐页面创建一个歌单。</p>
      <p v-if="displayedError" class="collect-error" role="alert">{{ displayedError }}</p>
      <div class="collect-actions"><button type="button" class="button button-secondary" :disabled="saving" @click="$emit('close')">取消</button><button type="submit" class="button button-primary" :disabled="blocked || !selectedPlaylist || !track">{{ saving ? '正在保存…' : collected ? '取消收藏' : '收藏' }}</button></div>
    </form>
  </AppDialog>
</template>

<style scoped src="./MusicCollectDialog.css"></style>
