<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import AppCheckbox from '../common/AppCheckbox.vue'
import AppDialog from '../common/AppDialog.vue'
import AppSelect from '../common/AppSelect.vue'
import MusicArtwork from './MusicArtwork.vue'
import MusicVirtualList from './MusicVirtualList.vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicPlaylist, MusicTrack } from '../../types/music'

const props = defineProps<{ open: boolean; playlist: MusicPlaylist | null }>()
const emit = defineEmits<{ close: [] }>()
const library = useMusicLibrary()
const selected = ref(new Set<string>())
const targetId = ref('')
const saving = ref<'collect' | 'remove' | ''>('')
const error = ref('')
const fieldId = useId()
const tracks = computed(() => props.playlist?.tracks ?? [])
const allSelected = computed(() => tracks.value.length > 0 && selected.value.size === tracks.value.length)
const playlistOptions = computed(() => library.playlists.value.filter((playlist) => playlist.kind === 'local').map((playlist) => ({ value: playlist.id, label: playlist.name })))
const blocked = computed(() => !!saving.value || library.busy.value || library.loading.value)

watch(() => props.open, (open) => {
  selected.value.clear()
  if (!open) return
  targetId.value = playlistOptions.value[0]?.value ?? ''
  error.value = ''
})

function trackLines(track: MusicTrack) {
  const { title, artist } = getMusicDisplayInfo(track)
  return artist ? [title, artist] : [title]
}

function selectAll(checked: boolean) {
  selected.value = new Set(checked ? tracks.value.map((track) => track.id) : [])
}

function selectTrack(id: string, checked: boolean) {
  if (checked) selected.value.add(id)
  else selected.value.delete(id)
}

async function apply(action: 'collect' | 'remove') {
  const playlist = props.playlist
  if (!playlist || !selected.value.size || blocked.value) return
  const selectedTracks = tracks.value.filter((track) => selected.value.has(track.id))
  saving.value = action
  error.value = ''
  try {
    const success = action === 'collect'
      ? await library.addTracksToPlaylist(targetId.value, selectedTracks)
      : await library.removeTracksFromPlaylist(playlist.id, selectedTracks.map((track) => track.id))
    if (success) emit('close')
    else error.value = library.error.value || '批量操作失败，请重试。'
  } finally { saving.value = '' }
}
</script>

<template>
  <AppDialog class="music-batch-dialog" :open="open" title="批量操作" :busy="!!saving" @close="emit('close')">
    <p class="music-batch-name" :title="playlist?.name">{{ playlist?.name }}</p>
    <div class="music-batch-selection">
      <AppCheckbox :model-value="allSelected" :indeterminate="selected.size > 0 && !allSelected" :disabled="blocked || !tracks.length" @update:model-value="selectAll">全选</AppCheckbox>
      <span role="status">已选 <AppAnimatedNumber :value="selected.size" /> / {{ tracks.length }} 首</span>
    </div>
    <MusicVirtualList v-if="open" v-slot="{ track }" class="music-batch-tracks" :tracks="tracks" label="选择歌曲" :row-height="54">
      <AppCheckbox class="music-batch-track" :model-value="selected.has(track.id)" :disabled="blocked" @update:model-value="selectTrack(track.id, $event)">
        <MusicArtwork class="music-batch-art" :src="track.artwork" />
        <span class="music-batch-copy" :title="track.fileName">
          <span v-for="(line, index) in trackLines(track)" :key="index">{{ line }}</span>
        </span>
      </AppCheckbox>
    </MusicVirtualList>
    <div v-if="playlistOptions.length" class="music-batch-target"><label class="field-label" :for="fieldId">收藏到歌单</label><AppSelect :id="fieldId" v-model="targetId" :options="playlistOptions" :disabled="blocked" /><p class="music-batch-note">已在目标歌单中的歌曲不会重复添加。</p></div>
    <p v-else class="music-batch-note">请先创建本地歌单，再批量收藏。</p>
    <p class="music-batch-note">移除只影响当前歌单，已缓存音频将保留。<template v-if="playlist?.kind === 'github'">再次同步时，仓库中仍存在的歌曲会重新加入。</template></p>
    <p v-if="error" class="music-batch-error" role="alert">{{ error }}</p>
    <div class="music-batch-actions">
      <button type="button" class="button" :disabled="!!saving" @click="emit('close')">取消</button>
      <button type="button" class="button music-batch-remove" :disabled="blocked || !selected.size" @click="apply('remove')">{{ saving === 'remove' ? '正在移除…' : '移除所选' }}</button>
      <button type="button" class="button button-primary" :disabled="blocked || !selected.size || !targetId" @click="apply('collect')">{{ saving === 'collect' ? '正在收藏…' : '收藏所选' }}</button>
    </div>
  </AppDialog>
</template>

<style scoped src="./MusicBatchDialog.css"></style>
