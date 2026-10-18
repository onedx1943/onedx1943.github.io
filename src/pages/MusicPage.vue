<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Music2, Plus, Settings2 } from '@lucide/vue'
import EmptyState from '../components/common/EmptyState.vue'
import AppDialog from '../components/common/AppDialog.vue'
import AppInput from '../components/common/AppInput.vue'
import MusicLibrarySidebar from '../components/music/MusicLibrarySidebar.vue'
import MusicLibraryOverview from '../components/music/MusicLibraryOverview.vue'
import MusicPlaylistHero from '../components/music/MusicPlaylistHero.vue'
import MusicTrackList from '../components/music/MusicTrackList.vue'
import MusicPlaylistDialog from '../components/music/MusicPlaylistDialog.vue'
import MusicCollectDialog from '../components/music/MusicCollectDialog.vue'
import MusicBatchDialog from '../components/music/MusicBatchDialog.vue'
import { useMusicLibrary } from '../composables/useMusicLibrary'
import { useMusicPlayer } from '../composables/useMusicPlayer'
import { usePlayerPanel } from '../composables/usePlayerPanel'
import { getMusicDisplayInfo } from '../services/musicDisplay'
import type { MusicPlaylist, MusicTrack } from '../types/music'

const library = useMusicLibrary()
const player = useMusicPlayer()
const { activePanel, togglePanel } = usePlayerPanel()
const { playlists, selectedId, selectedPlaylist, cachedTracks, loading, error, syncWarning, busy, syncingId } = library
const { track, state } = player
const filter = ref('')
const creating = ref<'local' | 'github' | null>(null)
const collecting = ref<MusicTrack | null>(null)
const batchOpen = ref(false)
const removing = ref<{ kind: 'playlist'; playlist: MusicPlaylist } | { kind: 'track'; playlist: MusicPlaylist; track: MusicTrack } | { kind: 'cache'; track: MusicTrack } | null>(null)
const removingBusy = ref(false)
const removeError = ref('')
const cacheView = computed(() => selectedId.value === '__cached__')
const tracks = computed(() => cacheView.value ? cachedTracks.value : selectedPlaylist.value?.tracks ?? [])
const cachedBytes = computed(() => cachedTracks.value.reduce((total, item) => total + item.size, 0))
const cachedTrackIds = computed(() => cachedTracks.value.map((item) => item.id))
const visibleTracks = computed(() => {
  const query = filter.value.trim().toLocaleLowerCase()
  return tracks.value.filter((item) => {
    const info = getMusicDisplayInfo(item)
    return [info.title, info.artist, item.fileName].some((value) => value.toLocaleLowerCase().includes(query))
  })
})
const heading = computed(() => cacheView.value ? '已缓存音乐' : selectedPlaylist.value?.name ?? '我的音乐')
const isSyncing = computed(() => !!syncingId.value && syncingId.value === selectedId.value)

onMounted(() => { void library.load() })

function selectPlaylist(id: string) {
  filter.value = ''
  batchOpen.value = false
  library.selectPlaylist(id)
}

function playTrack(item: MusicTrack) {
  if (track.value?.id === item.id && (state.value === 'playing' || state.value === 'paused')) player.toggle()
  else player.playTrack(item)
}

function askRemoveTrack(item: MusicTrack) {
  removeError.value = ''
  if (cacheView.value) removing.value = { kind: 'cache', track: item }
  else if (selectedPlaylist.value) removing.value = { kind: 'track', playlist: selectedPlaylist.value, track: item }
}

function askRemovePlaylist() {
  if (!selectedPlaylist.value) return
  removeError.value = ''
  removing.value = { kind: 'playlist', playlist: selectedPlaylist.value }
}

async function confirmRemove() {
  const target = removing.value
  if (!target || removingBusy.value) return
  removingBusy.value = true
  removeError.value = ''
  try {
    const success = target.kind === 'playlist'
      ? await library.removePlaylist(target.playlist.id)
      : target.kind === 'cache'
        ? await library.removeCachedTrack(target.track.id)
        : await library.removeTrackFromPlaylist(target.playlist.id, target.track.id)
    if (success) removing.value = null
    else removeError.value = library.error.value || '移除失败，请重试。'
  } finally { removingBusy.value = false }
}
</script>

<template>
  <div class="music-layout">
    <MusicLibrarySidebar :playlists="playlists" :selected-id="selectedId" :cached-count="cachedTracks.length" :cached-bytes="cachedBytes" :disabled="busy || loading" @select="selectPlaylist" @create="creating = $event" />
    <section class="music-content" aria-label="我的音乐">
      <header v-if="!cacheView && !selectedPlaylist" class="music-page-heading">
        <div><p class="music-eyebrow">音乐资料库 · LIBRARY</p><h1>我的音乐</h1><p class="music-page-description">{{ playlists.length }} 个歌单，{{ cachedTracks.length }} 首离线。挑一个，让房间有声音。</p></div>
        <div class="music-page-actions">
          <button type="button" class="button music-create" :disabled="busy || loading" @click="creating = 'local'"><Plus :size="17" aria-hidden="true" />创建歌单</button>
          <button type="button" class="music-settings" aria-label="音乐播放设置" title="音乐播放设置" :aria-expanded="activePanel === 'music-settings'" @click="togglePanel('music-settings')"><Settings2 :size="19" aria-hidden="true" /></button>
        </div>
      </header>
      <div v-if="error" class="music-page-error" role="alert"><p>{{ error }}</p><button v-if="!selectedPlaylist" type="button" class="button button-secondary" :disabled="loading" @click="cacheView ? library.refreshCache() : library.load()">重试</button></div>
      <p v-if="syncWarning" class="music-page-status" role="status">{{ syncWarning }}</p>
      <p v-if="loading" class="music-page-status" role="status">正在读取音乐库…</p>
      <p v-if="isSyncing" class="music-page-status" role="status">正在同步歌单…</p>
      <div v-if="!cacheView && !selectedPlaylist && !loading" class="music-main-grid">
        <MusicLibraryOverview :playlists="playlists" :cached-count="cachedTracks.length" :cached-bytes="cachedBytes" @select="selectPlaylist" />
      </div>
      <template v-if="cacheView || selectedPlaylist">
        <MusicPlaylistHero :title="heading" :count="tracks.length" :kind="cacheView ? 'cache' : selectedPlaylist!.kind" :syncing="isSyncing" :busy="busy" :sync-disabled="busy || !!syncingId" :artwork="tracks.find((item) => item.artwork)?.artwork" @batch="batchOpen = true" @play="player.playAll(tracks)" @sync="selectedPlaylist && library.syncPlaylist(selectedPlaylist.id)" @cancel-sync="library.cancelSync" @remove="askRemovePlaylist" />
      <div class="music-main-grid">
        <section class="music-song-panel" aria-label="歌单歌曲">
          <div class="music-toolbar"><h3>歌曲 <span>{{ tracks.length }}</span></h3><div class="music-filter"><AppInput v-model="filter" type="search" aria-label="搜索歌曲或歌手" placeholder="搜索歌曲或歌手" /></div></div>
          <div class="music-track-heading" aria-hidden="true"><span>歌曲</span><span>歌手</span><span>大小</span></div>
          <MusicTrackList v-if="visibleTracks.length" :tracks="visibleTracks" :active-track-id="track?.id" :cached-track-ids="cachedTrackIds" :cache-view="cacheView" :playing="state === 'playing'" :disabled="busy || isSyncing" @play="playTrack" @collect="collecting = $event" @remove="askRemoveTrack" />
          <div v-else-if="!loading && !isSyncing" class="music-library-empty"><EmptyState :icon="Music2" :title="filter.trim() ? '没有找到歌曲' : cacheView ? '还没有缓存的音乐' : '歌单中还没有歌曲'" :description="filter.trim() ? '试试其他歌曲名称。' : cacheView ? '播放时缓存的歌曲会显示在这里。' : selectedPlaylist?.kind === 'github' ? '同步歌单，加载仓库中的音频。' : '从收藏的歌单中选择歌曲，收藏到这里。'" /></div>
        </section>
      </div>
      </template>
    </section>
  </div>

  <MusicPlaylistDialog :open="creating !== null" :kind="creating ?? 'local'" @close="creating = null" />
  <MusicCollectDialog :open="collecting !== null" :track="collecting" @close="collecting = null" />
  <MusicBatchDialog :open="batchOpen" :playlist="selectedPlaylist ?? null" @close="batchOpen = false" />
  <AppDialog :open="removing !== null" :title="removing?.kind === 'playlist' ? '删除歌单' : removing?.kind === 'cache' ? '移除音频缓存' : '从歌单移除歌曲'" :busy="removingBusy" @close="removing = null">
    <p v-if="removing?.kind === 'playlist'" class="music-remove-copy">删除歌单「{{ removing.playlist.name }}」及其中的歌曲记录。已缓存音频将保留。</p>
    <p v-else-if="removing?.kind === 'cache'" class="music-remove-copy">移除「{{ removing.track.title }}」的音频缓存。歌单中的歌曲记录将保留，再次播放时需要联网。</p>
    <template v-else-if="removing?.kind === 'track'"><p class="music-remove-copy">从「{{ removing.playlist.name }}」移除「{{ removing.track.title }}」。</p><p v-if="removing.playlist.kind === 'github'" class="music-remove-note">再次同步此歌单时，仓库中仍存在的歌曲会重新加入。</p></template>
    <p v-if="removeError" class="music-remove-error" role="alert">{{ removeError }}</p>
    <div class="music-remove-actions"><button type="button" class="button button-secondary" :disabled="removingBusy" @click="removing = null">取消</button><button type="button" class="button button-secondary music-remove-confirm" :disabled="removingBusy" @click="confirmRemove">{{ removingBusy ? '正在移除…' : '确认移除' }}</button></div>
  </AppDialog>
</template>

<style scoped src="./MusicPage.css"></style>
