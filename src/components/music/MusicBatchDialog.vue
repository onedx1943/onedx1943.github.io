<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import AppCheckbox from '../common/AppCheckbox.vue'
import AppDialog from '../common/AppDialog.vue'
import AppSelect from '../common/AppSelect.vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicPlaylist } from '../../types/music'

const props = defineProps<{ open: boolean; playlist: MusicPlaylist | null }>()
const emit = defineEmits<{ close: [] }>()
const library = useMusicLibrary()
const selected = ref<string[]>([])
const targetId = ref('')
const saving = ref<'collect' | 'remove' | ''>('')
const error = ref('')
const fieldId = useId()
const tracks = computed(() => props.playlist?.tracks ?? [])
const displayTracks = computed(() => tracks.value.map((track) => ({ track, ...getMusicDisplayInfo(track) })))
const selectedTracks = computed(() => tracks.value.filter((track) => selected.value.includes(track.id)))
const allSelected = computed(() => tracks.value.length > 0 && selectedTracks.value.length === tracks.value.length)
const playlistOptions = computed(() => library.playlists.value.filter((playlist) => playlist.kind === 'local').map((playlist) => ({ value: playlist.id, label: playlist.name })))
const blocked = computed(() => !!saving.value || library.busy.value || library.loading.value)

watch(() => props.open, (open) => {
  if (!open) return
  selected.value = []
  targetId.value = playlistOptions.value[0]?.value ?? ''
  error.value = ''
})

function selectTrack(id: string, checked: boolean) {
  selected.value = checked ? [...selected.value, id] : selected.value.filter((item) => item !== id)
}

async function apply(action: 'collect' | 'remove') {
  const playlist = props.playlist
  if (!playlist || !selectedTracks.value.length || blocked.value) return
  saving.value = action
  error.value = ''
  try {
    const success = action === 'collect'
      ? await library.addTracksToPlaylist(targetId.value, selectedTracks.value)
      : await library.removeTracksFromPlaylist(playlist.id, selectedTracks.value.map((track) => track.id))
    if (success) emit('close')
    else error.value = library.error.value || '批量操作失败，请重试。'
  } finally { saving.value = '' }
}
</script>

<template>
  <AppDialog :open="open" title="批量操作" :busy="!!saving" @close="emit('close')">
    <p class="music-batch-name">{{ playlist?.name }}</p>
    <div class="music-batch-selection">
      <AppCheckbox :model-value="allSelected" :indeterminate="selectedTracks.length > 0 && !allSelected" :disabled="blocked || !tracks.length" @update:model-value="selected = $event ? tracks.map((track) => track.id) : []">全选</AppCheckbox>
      <span>已选 {{ selectedTracks.length }} / {{ tracks.length }} 首</span>
    </div>
    <div class="music-batch-tracks" role="group" aria-label="选择歌曲">
      <AppCheckbox v-for="item in displayTracks" :key="item.track.id" class="music-batch-track" :model-value="selected.includes(item.track.id)" :disabled="blocked" @update:model-value="selectTrack(item.track.id, $event)">
        <span class="music-batch-track-title" :title="item.track.fileName">{{ item.title }}</span><span v-if="item.artist" class="music-batch-track-artist">{{ item.artist }}</span>
      </AppCheckbox>
    </div>
    <div v-if="playlistOptions.length" class="music-batch-target"><label class="field-label" :for="fieldId">收藏到歌单</label><AppSelect :id="fieldId" v-model="targetId" :options="playlistOptions" :disabled="blocked" /><p class="music-batch-note">已在目标歌单中的歌曲不会重复添加。</p></div>
    <p v-else class="music-batch-note">请先创建本地歌单，再批量收藏。</p>
    <p class="music-batch-note">移除只影响当前歌单，已缓存音频将保留。<template v-if="playlist?.kind === 'github'">再次同步时，仓库中仍存在的歌曲会重新加入。</template></p>
    <p v-if="error" class="music-batch-error" role="alert">{{ error }}</p>
    <div class="music-batch-actions">
      <button type="button" class="button button-secondary" :disabled="!!saving" @click="emit('close')">取消</button>
      <button type="button" class="button button-secondary music-batch-remove" :disabled="blocked || !selectedTracks.length" @click="apply('remove')">{{ saving === 'remove' ? '正在移除…' : '移除所选' }}</button>
      <button type="button" class="button button-primary" :disabled="blocked || !selectedTracks.length || !targetId" @click="apply('collect')">{{ saving === 'collect' ? '正在收藏…' : '收藏所选' }}</button>
    </div>
  </AppDialog>
</template>

<style scoped src="./MusicBatchDialog.css"></style>
