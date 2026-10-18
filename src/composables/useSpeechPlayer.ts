import { computed, readonly, ref, shallowRef, toRaw } from 'vue'
import { DEFAULT_LISTENING_SETTINGS, loadListeningSettings, saveListeningSettings } from '../services/listeningSettings'
import type { ListeningSettings } from '../services/listeningSettings'
import { updateNovelProgress } from '../services/novelStorage'
import { chapterSpeechSegments } from '../services/speechText'
import type { NovelBook, NovelChapter, StoredNovel } from '../types/novel'

type SpeechState = 'idle' | 'playing' | 'paused' | 'loading' | 'ended' | 'error'
const supported = ref(false)
const voices = shallowRef<SpeechSynthesisVoice[]>([])
const settings = ref<ListeningSettings>({ ...DEFAULT_LISTENING_SETTINGS })
const settingsError = ref('')
const state = ref<SpeechState>('idle')
const book = shallowRef<NovelBook | null>(null)
const segmentIndex = ref(0)
const segmentCount = ref(0)
const error = ref('')
let synthesis: SpeechSynthesis | null = null
let utterance: SpeechSynthesisUtterance | null = null
let chapters: NovelChapter[] = []
let segments: string[] = []
let generation = 0
let initialized = false
let pendingChapter: number | null = null
let progressRequest: AbortController | null = null

const selectedVoice = computed(() => settings.value.voiceURI
  ? voices.value.find((voice) => voice.voiceURI === settings.value.voiceURI)
  : voices.value[0])
const availabilityError = computed(() => {
  if (!supported.value) return '当前浏览器不支持听书，请使用支持语音朗读的 PC 浏览器。'
  if (!voices.value.length) return '未找到本机中文语音，请在系统中安装中文语音后重新打开浏览器。'
  if (!selectedVoice.value) return '已保存的人声当前不可用，请前往设置重新选择。'
  return ''
})

function refreshVoices() {
  voices.value = synthesis?.getVoices().filter((voice) => voice.lang.startsWith('zh-') && voice.localService) ?? []
}

function initialize() {
  if (initialized) return
  initialized = true
  const loaded = loadListeningSettings()
  if (loaded.ok) settings.value = loaded.value
  else settingsError.value = loaded.error
  supported.value = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  if (supported.value) {
    synthesis = window.speechSynthesis
    refreshVoices()
    synthesis.addEventListener('voiceschanged', refreshVoices)
  }
  window.addEventListener('pagehide', stop)
}

function cancelCurrent() {
  // cancel 可能迟到触发 end/error；旧回调不得推进新的章节。
  generation += 1
  progressRequest?.abort()
  progressRequest = null
  if (utterance) {
    utterance.onend = null
    utterance.onerror = null
  }
  utterance = null
  synthesis?.cancel()
}

function stop() {
  cancelCurrent()
  pendingChapter = null
  segmentIndex.value = 0
  state.value = 'idle'
  error.value = ''
}

function clear() {
  stop()
  book.value = null
  chapters = []
  segments = []
  segmentCount.value = 0
}

function clearBook(id: string) {
  if (book.value?.id === id) clear()
}

function dispose() {
  clear()
  synthesis?.removeEventListener('voiceschanged', refreshVoices)
  window.removeEventListener('pagehide', stop)
  synthesis = null
  initialized = false
}

function fail(message: string) {
  state.value = 'error'
  error.value = message
}

function speechError(code: string): string {
  if (code === 'not-allowed') return '浏览器阻止了朗读，请点击播放重试。'
  if (code === 'voice-unavailable' || code === 'language-unavailable') return '所选中文人声不可用，请前往设置重新选择。'
  if (code === 'audio-busy' || code === 'audio-hardware') return '音频设备暂不可用，请检查输出设备后重试。'
  if (code === 'canceled' || code === 'interrupted') return '听书被中断，请点击播放重试。'
  return '语音朗读失败，请检查系统语音或在设置中更换人声后重试。'
}

function prepareChapter() {
  const chapter = book.value && chapters[book.value.chapterIndex]
  segments = chapter ? chapterSpeechSegments(chapter) : []
  segmentIndex.value = 0
  segmentCount.value = segments.length
}

async function advanceChapter(index: number) {
  const currentBook = book.value
  if (!currentBook || !chapters[index]) return
  const current = generation
  const request = new AbortController()
  progressRequest = request
  pendingChapter = index
  state.value = 'loading'
  error.value = ''
  try {
    const updated = await updateNovelProgress(currentBook.id, index, chapters[index]!.title, {
      importedAt: currentBook.importedAt,
      signal: request.signal,
    })
    if (current !== generation) return
    book.value = updated
    pendingChapter = null
    prepareChapter()
    state.value = 'playing'
    speakSegment()
  } catch (cause) {
    if (current === generation) fail(cause instanceof Error ? cause.message : '下一章进度保存失败，请点击播放重试。')
  } finally {
    if (progressRequest === request) progressRequest = null
  }
}

function speakSegment() {
  if (!synthesis || !book.value || state.value !== 'playing') return
  if (availabilityError.value) {
    fail(availabilityError.value)
    return
  }
  const text = segments[segmentIndex.value]
  if (!text) {
    finishChapter()
    return
  }
  const current = generation
  const speech = new SpeechSynthesisUtterance(text)
  utterance = speech
  speech.voice = selectedVoice.value!
  speech.lang = selectedVoice.value!.lang
  speech.rate = settings.value.rate
  speech.pitch = settings.value.pitch
  speech.onend = () => {
    if (current !== generation || utterance !== speech) return
    utterance = null
    if (segmentIndex.value + 1 < segments.length) {
      segmentIndex.value += 1
      if (state.value === 'playing') speakSegment()
    } else finishChapter()
  }
  speech.onerror = (event) => {
    if (current !== generation || utterance !== speech) return
    utterance = null
    fail(speechError(event.error))
  }
  try {
    synthesis.resume()
    synthesis.speak(speech)
  } catch {
    utterance = null
    fail('无法开始朗读，请点击播放重试，或在设置中检查本机中文人声。')
  }
}

function finishChapter() {
  if (!book.value) return
  if (book.value.chapterIndex + 1 >= chapters.length) {
    state.value = 'ended'
    return
  }
  pendingChapter = book.value.chapterIndex + 1
  if (state.value === 'playing') void advanceChapter(pendingChapter)
}

function start(novel: StoredNovel) {
  initialize()
  clear()
  book.value = { ...toRaw(novel.book) }
  chapters = toRaw(novel.chapters)
  prepareChapter()
  state.value = 'playing'
  speakSegment()
}

function toggle() {
  if (!book.value || state.value === 'loading') return
  if (state.value === 'playing') {
    synthesis?.pause()
    state.value = 'paused'
    return
  }
  if (availabilityError.value) {
    fail(availabilityError.value)
    return
  }
  error.value = ''
  if (pendingChapter !== null) {
    void advanceChapter(pendingChapter)
    return
  }
  if (state.value === 'paused' && utterance) {
    state.value = 'playing'
    synthesis?.resume()
    return
  }
  if (state.value === 'idle' || state.value === 'ended') segmentIndex.value = 0
  state.value = 'playing'
  speakSegment()
}

function saveSettings(value: ListeningSettings) {
  if (value.voiceURI && !voices.value.some((voice) => voice.voiceURI === value.voiceURI)) {
    return { ok: false as const, error: '所选人声当前不可用，请重新选择后保存。' }
  }
  const result = saveListeningSettings(value)
  if (!result.ok) return result
  const changed = value.voiceURI !== settings.value.voiceURI || value.rate !== settings.value.rate || value.pitch !== settings.value.pitch
  settings.value = { ...value }
  settingsError.value = ''
  if (changed && (state.value === 'playing' || state.value === 'paused')) {
    const wasPlaying = state.value === 'playing'
    cancelCurrent()
    if (wasPlaying) {
      if (pendingChapter !== null) void advanceChapter(pendingChapter)
      else speakSegment()
    }
  }
  return result
}

function currentNovel(id: string): StoredNovel | null {
  return book.value?.id === id ? { book: { ...book.value }, chapters } : null
}

const player = {
  supported: readonly(supported), voices: readonly(voices), settings: readonly(settings), settingsError: readonly(settingsError),
  state: readonly(state), book: readonly(book), segmentIndex: readonly(segmentIndex), segmentCount: readonly(segmentCount),
  error: readonly(error), availabilityError,
  initialize, dispose, start, toggle, stop, clear, clearBook, currentNovel, saveSettings,
}

export function useSpeechPlayer() { return player }

if (import.meta.hot) import.meta.hot.dispose(dispose)
