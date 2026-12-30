<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { ListMusic, LoaderCircle, Music2, Plus, Search, Settings, Star } from '@lucide/vue'
import AppActionMenu from '../components/common/AppActionMenu.vue'
import IconButton from '../components/common/IconButton.vue'
import RecentMusic from '../components/music/RecentMusic.vue'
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
const { track, state, history, historyError } = player
const knownTracks = computed(() => new Map([
  ...playlists.value.flatMap(playlist => playlist.tracks), ...cachedTracks.value,
  ...(track.value ? [track.value] : []),
].map(item => [item.id, item])))
const recentMusic = computed(() => history.value.map(entry => ({ ...entry.track, ...knownTracks.value.get(entry.track.id) })))
const filter = ref('')
const songPanel = ref<HTMLElement | null>(null)
const search = ref<HTMLElement | null>(null)
const creating = ref<'local' | 'github' | null>(null)
const collecting = ref<MusicTrack | null>(null)
const content = ref<HTMLElement | null>(null)
const batchOpen = ref(false)
const removing = ref<{ kind: 'playlist'; playlist: MusicPlaylist } | { kind: 'track'; playlist: MusicPlaylist; track: MusicTrack } | { kind: 'cache'; track: MusicTrack } | null>(null)
const removingBusy = ref(false)
const removeError = ref('')
const cacheView = computed(() => selectedId.value === '__cached__')
const tracks = computed(() => cacheView.value ? cachedTracks.value : selectedPlaylist.value?.tracks ?? [])
const cachedBytes = computed(() => cachedTracks.value.reduce((total, item) => total + item.size, 0))
const cachedTrackIds = computed(() => new Set(cachedTracks.value.map(item => item.id)))
const artwork = computed(() => tracks.value.find(item => item.artwork)?.artwork)
const visibleTracks = computed(() => {
  const query = filter.value.trim().toLocaleLowerCase()
  if (!query) return tracks.value
  return tracks.value.filter((item) => {
    const info = getMusicDisplayInfo(item)
    return [info.title, info.artist, item.fileName].some((value) => value.toLocaleLowerCase().includes(query))
  })
})
const heading = computed(() => cacheView.value ? '已缓存' : selectedPlaylist.value?.name ?? '音乐')
const isSyncing = computed(() => !!syncingId.value && syncingId.value === selectedId.value)

onMounted(() => { void library.load() })

let overviewScroll = 0
watch(selectedId, (id, previous) => {
  filter.value = ''
  batchOpen.value = false
  if (!previous) overviewScroll = window.scrollY
  const fromContent = content.value?.contains(document.activeElement)
  void nextTick(() => {
    window.scrollTo({ top: id ? 0 : overviewScroll, behavior: 'instant' })
    if (!fromContent || document.activeElement !== document.body) return
    const selector = id ? '.playlist-actions button' : `[data-playlist-id="${CSS.escape(previous)}"]`
    content.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  })
})

watch(filter, () => {
  if (!songPanel.value || !search.value) return
  const offset = songPanel.value.getBoundingClientRect().top - parseFloat(getComputedStyle(search.value).top)
  if (offset < 0) window.scrollBy({ top: offset, behavior: 'instant' })
})

function playTrack(item: MusicTrack) {
  if (track.value?.id === item.id && (state.value === 'playing' || state.value === 'paused')) player.toggle()
  else player.playTrack(item)
}

// 取消收藏也可能从当前歌单移除曲目，原入口消失时将焦点交给相邻行。
let dialogTrackIndex = -1
watch([collecting, removing], async ([collect, remove]) => {
  if (collect || remove) {
    const item = collect ?? (remove?.kind === 'playlist' ? undefined : remove?.track)
    dialogTrackIndex = item ? visibleTracks.value.findIndex(track => track.id === item.id) : -1
    return
  }
  await nextTick()
  if (document.activeElement !== document.body || !content.value) return
  const next = Math.min(dialogTrackIndex, visibleTracks.value.length - 1)
  const action = songPanel.value?.querySelector<HTMLElement>(`[data-index="${next}"] .action-menu-trigger`)
  const destination = action ?? content.value.querySelector<HTMLElement>('.playlist-actions button, .music-create button')
  destination?.focus({ preventScroll: true })
})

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
    <MusicLibrarySidebar :playlists="playlists" :selected-id="selectedId" :cached-count="cachedTracks.length" :cached-bytes="cachedBytes" :disabled="busy || loading" @select="library.selectPlaylist" @create="creating = $event" />
    <section ref="content" class="music-content" aria-label="我的音乐">
      <header v-if="!cacheView && !selectedPlaylist" class="music-page-heading">
        <h1>音乐</h1>
        <div class="music-page-actions">
          <IconButton plain label="音乐设置" :aria-expanded="activePanel === 'music-settings'" aria-controls="player-panel" @click="togglePanel('music-settings')">
            <Settings :size="23" aria-hidden="true" />
          </IconButton>
          <AppActionMenu class="music-create glass-surface" label="添加歌单" :disabled="busy || loading">
            <template #trigger><Plus :size="23" aria-hidden="true" /></template>
            <button type="button" @click="creating = 'local'"><ListMusic :size="18" aria-hidden="true" />创建歌单</button>
            <button type="button" @click="creating = 'github'"><Star :size="18" aria-hidden="true" />收藏 GitHub 歌单</button>
          </AppActionMenu>
        </div>
      </header>
      <div v-if="error" class="music-page-error" role="alert"><p>{{ error }}</p><button v-if="!selectedPlaylist" type="button" class="button" :disabled="loading" @click="cacheView ? library.refreshCache() : library.load()">重试</button></div>
      <p v-if="syncWarning" class="music-page-status" role="status">{{ syncWarning }}</p>
      <p v-if="loading" class="music-page-status" role="status">正在读取音乐库…</p>
      <template v-if="!cacheView && !selectedPlaylist">
        <RecentMusic :tracks="recentMusic" :active-track-id="track?.id" :playing="state === 'playing'" :error="historyError" @play="player.continueTrack" />
        <MusicLibraryOverview v-if="!loading || playlists.length" :playlists="playlists" @select="library.selectPlaylist" />
      </template>
      <template v-if="cacheView || selectedPlaylist">
        <MusicPlaylistHero :key="selectedId" :title="heading" :count="tracks.length" :cached-bytes="cachedBytes"
          :kind="cacheView ? 'cache' : selectedPlaylist!.kind" :artwork="artwork"
          :syncing="isSyncing" :busy="busy" :sync-disabled="busy || !!syncingId"
          @back="library.selectPlaylist('')" @batch="batchOpen = true" @play="player.playAll(tracks)"
          @sync="selectedPlaylist && library.syncPlaylist(selectedPlaylist.id)" @cancel-sync="library.cancelSync" @remove="askRemovePlaylist" />
        <section ref="songPanel" class="music-song-panel" aria-label="歌单歌曲">
          <div ref="search" class="music-search">
            <AppInput v-model="filter" type="search" aria-label="搜索歌曲或歌手" placeholder="搜索歌曲或歌手" />
          </div>
          <p v-if="isSyncing" class="music-page-status" role="status"><LoaderCircle :size="16" aria-hidden="true" />正在同步歌单…</p>
          <MusicTrackList v-if="visibleTracks.length" :key="selectedId" :tracks="visibleTracks" :filtered="!!filter.trim()"
            :active-track-id="track?.id" :cached-track-ids="cachedTrackIds" :cache-view="cacheView" :playing="state === 'playing'"
            :disabled="busy || isSyncing" @play="playTrack" @collect="collecting = $event" @remove="askRemoveTrack" />
          <div v-else-if="!loading && !isSyncing" class="music-library-empty"><EmptyState :icon="filter.trim() ? Search : Music2" :title="filter.trim() ? '没有找到歌曲' : cacheView ? '还没有缓存的音乐' : '歌单中还没有歌曲'" :description="filter.trim() ? '试试其他歌曲名称。' : cacheView ? '播放时缓存的歌曲会显示在这里。' : selectedPlaylist?.kind === 'github' ? '同步歌单，加载仓库中的音频。' : '从其他歌单选择歌曲并收藏到这里。'" /></div>
        </section>
      </template>
    </section>
  </div>

  <MusicPlaylistDialog :open="creating !== null" :kind="creating ?? 'local'" @close="creating = null" />
  <MusicCollectDialog :open="collecting !== null" :track="collecting" @close="collecting = null" />
  <MusicBatchDialog :open="batchOpen" :playlist="selectedPlaylist ?? null" @close="batchOpen = false" />
  <AppDialog :open="removing !== null" :title="removing?.kind === 'playlist' ? '删除歌单' : removing?.kind === 'cache' ? '移除音频缓存' : '从歌单移除歌曲'" :busy="removingBusy" @close="removing = null">
    <p v-if="removing?.kind === 'playlist'" class="music-remove-copy">删除歌单「{{ removing.playlist.name }}」及其中的歌曲记录。已缓存音频将保留。</p>
    <p v-else-if="removing?.kind === 'cache'" class="music-remove-copy">移除「{{ removing.track.title }}」的音频缓存。歌单中的歌曲记录将保留，再次播放时需要联网。</p>
    <template v-else-if="removing?.kind === 'track'"><p class="music-remove-copy">从「{{ removing.playlist.name }}」移除「{{ removing.track.title }}」。</p><p class="music-remove-note">已缓存音频将保留。<template v-if="removing.playlist.kind === 'github'">再次同步此歌单时，仓库中仍存在的歌曲会重新加入。</template></p></template>
    <p v-if="removeError" class="music-remove-error" role="alert">{{ removeError }}</p>
    <div class="dialog-actions"><button type="button" class="button" :disabled="removingBusy" @click="removing = null">取消</button><button type="button" class="button button-danger" :disabled="removingBusy" @click="confirmRemove">{{ removingBusy ? '正在处理…' : removing?.kind === 'playlist' ? '删除歌单' : '移除' }}</button></div>
  </AppDialog>
</template>

<style scoped src="./MusicPage.css"></style>
