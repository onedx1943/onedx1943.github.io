import { ref, shallowRef, shallowReadonly } from 'vue'
import { DEFAULT_MUSIC_SETTINGS, loadMusicSettings, saveMusicSettings } from '../services/musicSettings'
import type { MusicSettings } from '../services/musicSettings'
import { loadMusicHistory, saveMusicHistory } from '../services/musicHistory'
import type { MusicHistoryEntry } from '../services/musicHistory'
import { getMusicAudio, getMusicLyrics, getCachedMusicTrack, getMusicCacheRevision, saveMusicAudio, saveMusicLyrics } from '../services/musicStorage'
import { downloadMusicAudio } from '../services/musicAudio'
import { readMusicMetadata } from '../services/musicMetadata'
import { useMusicDownloads } from './useMusicDownloads'
import { loadLyricIndex, loadLyricText } from '../services/githubMusic'
import { findTrackLyrics, parseLrc } from '../services/lyrics'
import { useMusicLibrary } from './useMusicLibrary'
import type { GithubLyric, MusicTrack } from '../types/music'

type MusicState = 'idle' | 'loading' | 'playing' | 'paused' | 'error'
const track = shallowRef<MusicTrack | null>(null)
const queue = shallowRef<MusicTrack[]>([])
const state = ref<MusicState>('idle')
const error = ref('')
const currentTime = ref(0)
const duration = ref(0)
const downloadProgress = ref<number | null>(null)
const cacheHint = ref('')
const cacheError = ref('')
const settings = ref<MusicSettings>({ ...DEFAULT_MUSIC_SETTINGS })
const muted = ref(false)
const settingsError = ref('')
const history = shallowRef<MusicHistoryEntry[]>([])
const historyError = ref('')
const lyrics = shallowRef<ReturnType<typeof parseLrc> | null>(null)
const lyricsLoading = ref(false)
const lyricsError = ref('')
let initialized = false
let audio: HTMLAudioElement | null = null
let hasPlayed = false
let savedPosition = 0
let objectUrl = ''
let generation = 0
let playRequest = 0
let downloadRequest: AbortController | null = null
let lyricRequest: AbortController | null = null
let lyricGeneration = 0
let lyricIndex: { source: string; entries: GithubLyric[] } | null = null

function initialize() {
  if (initialized) return
  initialized = true
  const loaded = loadMusicSettings()
  if (loaded.ok) settings.value = loaded.value
  else settingsError.value = loaded.error
  const saved = loadMusicHistory()
  if (saved.ok) { history.value = saved.value; historyError.value = '' }
  else historyError.value = saved.error
  window.addEventListener('pagehide', stop)
  window.addEventListener('music-cache-cleared', onCacheCleared)
}

function persistHistory() {
  const result = saveMusicHistory(history.value)
  historyError.value = result.ok ? '' : result.error
}

function recordPlayed() {
  if (!track.value || !audio) return
  hasPlayed = true
  savedPosition = audio.currentTime
  const entry = {
    track: { ...track.value, artwork: undefined, metadataRead: undefined },
    position: savedPosition, lastPlayedAt: Date.now(),
  }
  history.value = [entry, ...history.value.filter(item => item.track.id !== entry.track.id)].slice(0, 3)
  persistHistory()
}

function savePosition(force = false) {
  if (!hasPlayed || !audio || !track.value) return
  const position = audio.ended ? 0 : audio.currentTime
  // 播放中每五秒保存；暂停、跳转和离开页面时补存精确位置。
  if (!force && Math.abs(position - savedPosition) < 5) return
  savedPosition = position
  history.value = history.value.map(item => item.track.id === track.value!.id ? { ...item, position } : item)
  persistHistory()
}

function releaseAudio() {
  playRequest += 1
  if (audio) {
    audio.onplaying = audio.onpause = audio.onended = audio.onerror = audio.onwaiting = audio.ontimeupdate = audio.ondurationchange = audio.onloadedmetadata = null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    audio = null
  }
  hasPlayed = false
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = ''
}

function stop() {
  savePosition(true)
  generation += 1
  downloadRequest?.abort()
  downloadRequest = null
  lyricRequest?.abort()
  lyricGeneration += 1
  lyricsLoading.value = false
  releaseAudio()
  state.value = 'idle'
  error.value = ''
  currentTime.value = 0
  duration.value = 0
  downloadProgress.value = null
}

function dispose() {
  stop()
  track.value = null
  queue.value = []
  lyrics.value = null
  window.removeEventListener('pagehide', stop)
  window.removeEventListener('music-cache-cleared', onCacheCleared)
  initialized = false
}

function message(cause: unknown) { return cause instanceof Error ? cause.message : '音乐播放失败，请重试。' }

async function resume() {
  const element = audio
  if (!element) return
  const request = ++playRequest
  error.value = ''
  state.value = 'loading'
  try {
    await element.play()
    if (element === audio && request === playRequest) state.value = 'playing'
  } catch (cause) {
    if (element !== audio || request !== playRequest) return
    state.value = 'error'
    error.value = cause instanceof DOMException && cause.name === 'NotAllowedError'
      ? '浏览器暂未允许播放，请点击播放按钮重试。'
      : '音频无法播放，请检查文件是否损坏或浏览器是否支持此音频格式。'
  }
}

function mountAudio(blob: Blob, current: number, position: number) {
  const element = new Audio()
  audio = element
  objectUrl = URL.createObjectURL(blob)
  element.preload = 'auto'
  element.volume = settings.value.volume / 100
  element.muted = muted.value
  element.playbackRate = settings.value.rate
  element.onloadedmetadata = () => {
    if (current !== generation) return
    if (position > 0 && Number.isFinite(element.duration)) {
      element.currentTime = position < element.duration ? position : 0
      currentTime.value = element.currentTime
    }
  }
  element.onplaying = () => {
    if (current !== generation) return
    state.value = 'playing'
    if (!hasPlayed) recordPlayed()
  }
  element.onpause = () => {
    if (current !== generation) return
    savePosition(true)
    if (state.value !== 'idle' && state.value !== 'error') state.value = 'paused'
  }
  element.onwaiting = () => { if (current === generation && !element.paused) state.value = 'loading' }
  element.ontimeupdate = () => { if (current === generation) { currentTime.value = element.currentTime; savePosition() } }
  element.ondurationchange = () => { if (current === generation) duration.value = Number.isFinite(element.duration) ? element.duration : 0 }
  element.onerror = () => {
    if (current !== generation) return
    savePosition(true)
    playRequest += 1
    state.value = 'error'
    error.value = '音频无法解码，请移除此曲缓存后重试，或检查文件格式。'
  }
  element.onended = () => {
    if (current !== generation) return
    savePosition(true)
    if (settings.value.mode === 'single') { element.currentTime = 0; void resume() }
    else next()
  }
  element.src = objectUrl
  void resume()
}

async function loadTrack(value: MusicTrack, position = 0) {
  initialize()
  stop()
  const current = generation
  const revision = getMusicCacheRevision()
  track.value = { ...value }
  state.value = 'loading'
  cacheHint.value = '正在读取本地音频…'
  cacheError.value = ''
  lyrics.value = null
  const controller = new AbortController()
  downloadRequest = controller
  try {
    // 点播正在预下载的曲目时复用其结果，不再重复下载。
    await useMusicDownloads().pending(value.id)
    if (current !== generation) return
    let blob: Blob | null = null
    let enriched = { ...value }
    try {
      blob = await getMusicAudio(value.id)
      const saved = await getCachedMusicTrack(value.id)
      if (saved) enriched = { ...enriched, ...saved }
    } catch (cause) { if (current === generation) cacheError.value = message(cause) }
    if (current !== generation) return
    const cached = !!blob
    if (!blob) {
      cacheHint.value = '正在下载完整音频…'
      blob = await downloadMusicAudio(value, controller.signal, (fraction) => {
        if (current === generation) downloadProgress.value = fraction
      })
    }
    if (current !== generation) return
    const needsMetadata = !enriched.metadataRead
    if (needsMetadata) enriched = { ...enriched, ...await readMusicMetadata(blob) }
    if (current !== generation) return
    // 清理图片时在途的解析结果不能把刚清掉的封面带回来。
    if (revision < getMusicCacheRevision('images')) { enriched.artwork = undefined; enriched.metadataRead = undefined }
    track.value = enriched
    queue.value = queue.value.map(item => item.id === enriched.id ? enriched : item)
    cacheHint.value = cached ? '正在播放已缓存音频' : '本次使用下载的音频播放'
    try {
      if (!cached || needsMetadata) {
        const saved = await saveMusicAudio(enriched, blob, revision)
        if (current !== generation) return
        if (saved) cacheHint.value = '音频已缓存，可离线播放'
      }
      void useMusicLibrary().refreshCache()
    } catch (cause) {
      if (current !== generation) return
      cacheError.value = message(cause) + ' 本次仍可播放，缓存或歌曲信息未完整保存。'
    }
    if (current !== generation) return
    if (revision >= getMusicCacheRevision('lyrics')) void reloadLyrics()
    mountAudio(blob, current, position)
    if (needsMetadata) void useMusicLibrary().updateTrackMetadata(enriched, revision)
  } catch (cause) {
    if (current !== generation) return
    error.value = message(cause)
    state.value = 'error'
  } finally {
    if (downloadRequest === controller) downloadRequest = null
  }
}

function playTrack(value: MusicTrack) {
  if (!queue.value.some((item) => item.id === value.id)) queue.value = [...queue.value, { ...value }]
  void loadTrack(value)
}

function continueTrack(value: MusicTrack) {
  initialize()
  if (track.value?.id === value.id) {
    if (state.value === 'loading') return
    if (audio && !audio.error) { toggle(); return }
  }
  if (!queue.value.some(item => item.id === value.id)) queue.value = [...queue.value, { ...value }]
  void loadTrack(value, history.value.find(item => item.track.id === value.id)?.position ?? 0)
}

function playAll(values: readonly MusicTrack[]) {
  if (!values.length) return
  queue.value = [...new Map(values.map((item) => [item.id, { ...item }])).values()]
  void loadTrack(queue.value[0]!)
}

function toggle() {
  if (!track.value) return
  if (state.value === 'playing' || (state.value === 'loading' && audio && !audio.paused)) {
    playRequest += 1
    savePosition(true)
    audio?.pause()
    state.value = 'paused'
  } else if (audio && !audio.error) void resume()
  else if (state.value !== 'loading') void loadTrack(track.value)
}

function step(direction: number) {
  if (!queue.value.length) return
  const index = queue.value.findIndex((item) => item.id === track.value?.id)
  let nextIndex = (index + direction + queue.value.length) % queue.value.length
  if (settings.value.mode === 'random' && queue.value.length > 1) {
    const choices = queue.value.filter((_, position) => position !== index)
    void loadTrack(choices[Math.floor(Math.random() * choices.length)]!)
  } else void loadTrack(queue.value[nextIndex]!)
}
function previous() { step(-1) }
function next() { step(1) }

function seek(time: number) {
  if (audio && duration.value > 0 && Number.isFinite(time)) {
    audio.currentTime = Math.max(0, Math.min(time, duration.value))
    currentTime.value = audio.currentTime
    savePosition(true)
  }
}

function clearQueue() { stop(); queue.value = []; track.value = null; lyrics.value = null }

function close() { stop(); track.value = null; lyrics.value = null }

function removeFromQueue(id: string) {
  const index = queue.value.findIndex(item => item.id === id)
  if (index < 0) return
  const wasCurrent = track.value?.id === id
  queue.value = queue.value.filter(item => item.id !== id)
  if (!queue.value.length) clearQueue()
  else if (wasCurrent) void loadTrack(queue.value[Math.min(index, queue.value.length - 1)]!)
}

function onCacheCleared(event: Event) {
  const type = (event as CustomEvent<string>).detail
  if (type === 'images' || type === 'all') {
    if (track.value) track.value = { ...track.value, artwork: undefined, metadataRead: undefined }
    queue.value = queue.value.map(item => ({ ...item, artwork: undefined, metadataRead: undefined }))
  }
  if (type === 'lyrics' || type === 'all') {
    lyricRequest?.abort()
    lyricGeneration += 1
    lyrics.value = null
    lyricsLoading.value = false
    lyricsError.value = ''
  }
  if (type === 'audio' || type === 'all') cacheHint.value = ''
}

function toggleMuted() {
  muted.value = !muted.value
  if (audio) audio.muted = muted.value
}

async function reloadLyrics() {
  lyricRequest?.abort()
  const current = ++lyricGeneration
  const currentTrack = track.value
  if (!currentTrack) return
  const source = settings.value.lyricsApi
  const key = JSON.stringify([source, currentTrack.id])
  const revision = getMusicCacheRevision()
  const controller = new AbortController()
  lyricRequest = controller
  lyrics.value = null
  lyricsError.value = ''
  lyricsLoading.value = true
  try {
    let text: string | null = null
    try { text = await getMusicLyrics(key) } catch { /* 存储不可用时仍尝试在线歌词。 */ }
    if (current !== lyricGeneration) return
    if (text === null) {
      if (lyricIndex?.source !== source) {
        const entries = await loadLyricIndex(source, controller.signal)
        if (current !== lyricGeneration) return
        lyricIndex = { source, entries }
      }
      const entry = findTrackLyrics(lyricIndex.entries, currentTrack)
      if (!entry) return
      text = await loadLyricText(entry, controller.signal)
      if (current !== lyricGeneration) return
      try { await saveMusicLyrics(key, text, revision) }
      catch { if (current === lyricGeneration) lyricsError.value = '歌词已加载，但保存失败，离线时可能不可用。' }
    }
    if (current === lyricGeneration) lyrics.value = parseLrc(text)
  } catch (cause) {
    if (current === lyricGeneration) lyricsError.value = message(cause)
  } finally {
    if (current === lyricGeneration) lyricsLoading.value = false
    if (lyricRequest === controller) lyricRequest = null
  }
}

function saveSettings(value: MusicSettings) {
  const result = saveMusicSettings(value)
  if (!result.ok) return result
  const sourceChanged = value.lyricsApi.trim() !== settings.value.lyricsApi
  settings.value = { ...value, lyricsApi: value.lyricsApi.trim() }
  settingsError.value = ''
  if (audio) { audio.volume = value.volume / 100; audio.playbackRate = value.rate }
  if (sourceChanged) { lyricIndex = null; if (track.value) void reloadLyrics() }
  return result
}

const player = {
  track: shallowReadonly(track), queue: shallowReadonly(queue), state: shallowReadonly(state), error: shallowReadonly(error),
  currentTime: shallowReadonly(currentTime), duration: shallowReadonly(duration), downloadProgress: shallowReadonly(downloadProgress),
  cacheHint: shallowReadonly(cacheHint), cacheError: shallowReadonly(cacheError), settings: shallowReadonly(settings), settingsError: shallowReadonly(settingsError), muted: shallowReadonly(muted),
  lyrics: shallowReadonly(lyrics), lyricsLoading: shallowReadonly(lyricsLoading), lyricsError: shallowReadonly(lyricsError),
  history: shallowReadonly(history), historyError: shallowReadonly(historyError),
  initialize, dispose, playTrack, continueTrack, playAll, toggle, stop, close, previous, next, seek, clearQueue, removeFromQueue, reloadLyrics, saveSettings, toggleMuted,
}
export function useMusicPlayer() { return player }
if (import.meta.hot) import.meta.hot.dispose(dispose)
