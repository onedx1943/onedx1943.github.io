import { computed, ref, shallowReadonly, shallowRef } from 'vue'
import { contentsUrl, parseContentsUrl } from '../services/githubContents'
import { loadMusicTracks } from '../services/githubMusic'
import { deleteMusicAudio, deleteMusicPlaylist, loadCachedMusic, loadMusicPlaylists, mergeMusicTrackMetadata, saveMusicPlaylist } from '../services/musicStorage'
import type { MusicPlaylist, MusicTrack } from '../types/music'

const playlists = shallowRef<MusicPlaylist[]>([])
const cachedTracks = shallowRef<MusicTrack[]>([])
const selectedId = ref('')
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const syncWarning = ref('')
const syncingId = ref('')
const selectedPlaylist = computed(() => playlists.value.find((item) => item.id === selectedId.value))
// 爱心表示歌曲属于至少一个自建歌单，不把远程歌单计入收藏状态。
const collectedTrackIds = computed(() => new Set(playlists.value.filter((item) => item.kind === 'local').flatMap((item) => item.tracks.map((track) => track.id))))
let loaded = false
let syncRequest: AbortController | null = null
let loadRequest: Promise<void> | null = null
let mutationFinished = Promise.resolve()

function load() {
  if (!loadRequest) loadRequest = loadLibrary().finally(() => { loadRequest = null })
  return loadRequest
}

async function loadLibrary() {
  loading.value = true
  error.value = ''
  try {
    const [saved, cached] = await Promise.all([loadMusicPlaylists(), loadCachedMusic()])
    playlists.value = saved
    cachedTracks.value = cached
    loaded = true
  } catch (cause) { error.value = message(cause) }
  finally { loading.value = false }
}

function initialize() { if (!loaded) void load() }
function message(cause: unknown) { return cause instanceof Error ? cause.message : '音乐操作失败，请重试。' }

async function mutate(action: () => Promise<void>): Promise<boolean> {
  if (busy.value || loading.value) return false
  busy.value = true
  let finish = () => {}
  mutationFinished = new Promise<void>((resolve) => { finish = resolve })
  error.value = ''
  syncWarning.value = ''
  try { await action(); return true }
  catch (cause) { error.value = message(cause); return false }
  finally { busy.value = false; finish() }
}

async function storePlaylist(playlist: MusicPlaylist) {
  await saveMusicPlaylist(playlist)
  const exists = playlists.value.some((item) => item.id === playlist.id)
  playlists.value = exists ? playlists.value.map((item) => item.id === playlist.id ? playlist : item) : [...playlists.value, playlist]
}

function createPlaylist(name: string, kind: 'local' | 'github', apiUrl = '') {
  return mutate(async () => {
    const title = name.trim()
    if (!/^[\u4e00-\u9fa5\w-]+$/.test(title)) throw new Error('歌单名称只能包含中文、字母、数字、下划线或短横线。')
    if (playlists.value.some((item) => item.kind === kind && item.name === title)) throw new Error('同类歌单中已存在这个名称。')
    const playlist: MusicPlaylist = {
      id: crypto.randomUUID(), name: title, kind,
      apiUrl: kind === 'github' ? contentsUrl(parseContentsUrl(apiUrl)) : '', tracks: [], syncedAt: null,
    }
    await storePlaylist(playlist)
    selectedId.value = playlist.id
  })
}

function removePlaylist(id: string) {
  return mutate(async () => {
    await deleteMusicPlaylist(id)
    playlists.value = playlists.value.filter((item) => item.id !== id)
    if (selectedId.value === id) selectedId.value = ''
  })
}

async function syncPlaylist(id: string) {
  return mutate(async () => {
    const playlist = playlists.value.find((item) => item.id === id)
    if (!playlist || playlist.kind !== 'github') throw new Error('未找到可同步的远程歌单。')
    const controller = new AbortController()
    syncRequest = controller
    syncingId.value = id
    try {
      const { tracks, skipped } = await loadMusicTracks(playlist.apiUrl, controller.signal)
      controller.signal.throwIfAborted()
      if (!tracks.length && skipped.length) throw new Error(`全部 ${skipped.length} 首歌曲的信息无效，原歌单保持不变。${skipped[0]!.name}：${skipped[0]!.reason}`)
      const existingTracks = new Map(playlist.tracks.map((item) => [item.id, item]))
      const syncedTracks = tracks.map((item) => {
        const existing = existingTracks.get(item.id)
        return existing ? { ...existing, ...item, title: existing.title } : item
      })
      await storePlaylist({ ...playlist, tracks: syncedTracks, syncedAt: Date.now() })
      if (skipped.length) {
        const details = skipped.slice(0, 3).map((file) => `${file.name}：${file.reason}`).join('；')
        syncWarning.value = `「${playlist.name}」已同步 ${tracks.length} 首歌曲，跳过 ${skipped.length} 首。${details}${skipped.length > 3 ? '；其余歌曲的信息也无效。' : ''}`
      }
    } catch (cause) {
      if (controller.signal.aborted) throw new Error('已取消同步，原歌单保持不变。')
      throw cause
    } finally {
      syncRequest = null
      syncingId.value = ''
    }
  })
}

function cancelSync() { syncRequest?.abort() }
function selectPlaylist(id: string) {
  selectedId.value = id
  const playlist = selectedPlaylist.value
  if (id === '__cached__') void refreshCache()
  else if (playlist?.kind === 'github' && playlist.syncedAt === null) void syncPlaylist(id)
}

function addTrackToPlaylist(id: string, track: MusicTrack) {
  return mutate(async () => {
    const playlist = playlists.value.find((item) => item.id === id && item.kind === 'local')
    if (!playlist) throw new Error('请先创建并选择一个本地歌单。')
    if (playlist.tracks.some((item) => item.id === track.id)) throw new Error('这首歌已经在此歌单中。')
    await storePlaylist({ ...playlist, tracks: [...playlist.tracks, { ...track }] })
  })
}

function addTracksToPlaylist(id: string, tracks: readonly MusicTrack[]) {
  return mutate(async () => {
    const playlist = playlists.value.find((item) => item.id === id && item.kind === 'local')
    if (!playlist) throw new Error('请先创建并选择一个本地歌单。')
    const existing = new Set(playlist.tracks.map((item) => item.id))
    const additions = tracks.filter((item) => {
      if (existing.has(item.id)) return false
      existing.add(item.id)
      return true
    })
    if (additions.length) await storePlaylist({ ...playlist, tracks: [...playlist.tracks, ...additions.map((item) => ({ ...item }))] })
  })
}

function removeTracksFromPlaylist(id: string, trackIds: readonly string[]) {
  return mutate(async () => {
    const playlist = playlists.value.find((item) => item.id === id)
    if (!playlist) throw new Error('歌单已不存在。')
    const removed = new Set(trackIds)
    await storePlaylist({ ...playlist, tracks: playlist.tracks.filter((item) => !removed.has(item.id)) })
  })
}

function removeTrackFromPlaylist(id: string, trackId: string) {
  return mutate(async () => {
    const playlist = playlists.value.find((item) => item.id === id)
    if (!playlist) throw new Error('歌单已不存在。')
    await storePlaylist({ ...playlist, tracks: playlist.tracks.filter((item) => item.id !== trackId) })
  })
}

async function updateTrackMetadata(track: MusicTrack, expectedRevision?: number): Promise<boolean> {
  // 等待歌单写入完成，避免元数据刷新与批量操作或同步相互覆盖。
  while (busy.value || loading.value) {
    if (busy.value) await mutationFinished
    if (loading.value) await load()
  }
  let updated = false
  await mutate(async () => {
    updated = await mergeMusicTrackMetadata(track, expectedRevision)
    if (updated) await load()
  })
  return updated
}

async function refreshCache() {
  try { cachedTracks.value = await loadCachedMusic() }
  catch (cause) { error.value = message(cause) }
}

function removeCachedTrack(id: string) {
  return mutate(async () => {
    await deleteMusicAudio(id)
    cachedTracks.value = cachedTracks.value.filter((item) => item.id !== id)
  })
}

const library = {
  playlists: shallowReadonly(playlists), cachedTracks: shallowReadonly(cachedTracks),
  loading: shallowReadonly(loading), busy: shallowReadonly(busy), error: shallowReadonly(error), syncWarning: shallowReadonly(syncWarning), syncingId: shallowReadonly(syncingId),
  selectedId, selectedPlaylist, collectedTrackIds, initialize, load, selectPlaylist, createPlaylist, removePlaylist, syncPlaylist, cancelSync,
  addTrackToPlaylist, addTracksToPlaylist, removeTrackFromPlaylist, removeTracksFromPlaylist, updateTrackMetadata, refreshCache, removeCachedTrack,
}
export function useMusicLibrary() { return library }
if (import.meta.hot) import.meta.hot.dispose(cancelSync)
