import { computed, readonly, ref, shallowRef, toRaw } from 'vue'
import { DEFAULT_LISTENING_SETTINGS, loadListeningSettings, saveListeningSettings } from '../services/listeningSettings'
import type { ListeningSettings } from '../services/listeningSettings'
import { updateNovelProgress } from '../services/novelStorage'
import { chapterSpeechSegments, speechStartIndex, type SpeechSegment } from '../services/speechText'
import type { NovelBook, NovelChapter, StoredNovel } from '../types/novel'

type SpeechState = 'idle' | 'playing' | 'paused' | 'loading' | 'ended' | 'error'
const supported = ref(false)
const voices = shallowRef<SpeechSynthesisVoice[]>([])
const settings = ref<ListeningSettings>({ ...DEFAULT_LISTENING_SETTINGS })
const settingsError = ref('')
const state = ref<SpeechState>('idle')
const book = shallowRef<NovelBook | null>(null)
const range = shallowRef<{ chapterIndex: number; start: number; end: number; cursor: number } | null>(null)
const segmentIndex = ref(0)
const segmentCount = ref(0)
const error = ref('')
let synthesis: SpeechSynthesis | null = null
let utterance: SpeechSynthesisUtterance | null = null
let chapters: NovelChapter[] = []
let segments: SpeechSegment[] = []
let initialized = false

const selectedVoice = computed(() => settings.value.voiceURI
  ? voices.value.find((voice) => voice.voiceURI === settings.value.voiceURI)
  : voices.value[0])
const availabilityError = computed(() => {
  if (!supported.value) return '当前浏览器不支持听书，请使用支持语音朗读的浏览器。'
  if (!voices.value.length) return '未找到本机中文语音，请在系统中安装中文语音后重新打开浏览器。'
  if (!selectedVoice.value) return '已保存的人声当前不可用，请前往设置重新选择。'
  return ''
})

function refreshVoices() {
  voices.value = synthesis?.getVoices().filter((voice) => /^(zh|cmn)(?:[-_]|$)/i.test(voice.lang) && voice.localService) ?? []
}

function initialize() {
  if (initialized) return
  initialized = true
  const loaded = loadListeningSettings()
  if (loaded.ok) settings.value = loaded.value
  else settingsError.value = loaded.error
  supported.value = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance
  if (supported.value) {
    synthesis = window.speechSynthesis
    refreshVoices()
    synthesis.addEventListener('voiceschanged', refreshVoices)
  }
  window.addEventListener('pagehide', suspend)
  document.addEventListener('visibilitychange', checkPlayback)
}

function cancelCurrent() {
  // cancel 可能迟到触发 end/error；旧回调不得推进新的章节。
  if (utterance) {
    utterance.onend = null
    utterance.onerror = null
    utterance.onboundary = null
    utterance.onpause = null
  }
  utterance = null
  synthesis?.cancel()
}

function suspend() {
  if (state.value === 'playing' || state.value === 'paused') {
    cancelCurrent()
    state.value = 'paused'
  }
}

function checkPlayback() {
  if (document.visibilityState !== 'visible') return
  refreshVoices()
  // 部分手机切回前台时已丢失朗读任务，也不再补发 error 或 end。
  if (state.value === 'playing' && !synthesis?.speaking && !synthesis?.pending) suspend()
}

function stop() {
  cancelCurrent()
  state.value = 'idle'
  error.value = ''
}

function clear() {
  stop()
  book.value = null
  range.value = null
  chapters = []
  segments = []
  segmentIndex.value = 0
  segmentCount.value = 0
}

function clearBook(id: string) {
  if (book.value?.id === id) clear()
}

function dispose() {
  clear()
  synthesis?.removeEventListener('voiceschanged', refreshVoices)
  window.removeEventListener('pagehide', suspend)
  document.removeEventListener('visibilitychange', checkPlayback)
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

function prepareChapter(offset = -1, exact = false) {
  const chapter = book.value && chapters[book.value.chapterIndex]
  segments = chapter ? chapterSpeechSegments(chapter) : []
  segmentIndex.value = speechStartIndex(segments, offset, exact)
  segmentCount.value = segments.length
}

async function savePosition(current: NovelBook) {
  try {
    await updateNovelProgress(current.id, current.chapterIndex, current.chapterTitle, {
      importedAt: current.importedAt,
      offset: current.offset,
      content: chapters[current.chapterIndex].content,
      listening: true,
    })
  } catch (cause) {
    if (book.value !== current || (cause instanceof DOMException && cause.name === 'AbortError')) return
    cancelCurrent()
    fail(cause instanceof Error ? cause.message : '听书进度保存失败，请点击播放重试。')
  }
}

function speakSegment() {
  if (!book.value || state.value !== 'playing') return
  if (!synthesis || availabilityError.value) {
    fail(availabilityError.value)
    return
  }
  const segment = segments[segmentIndex.value]
  if (!segment) {
    finishChapter()
    return
  }
  const { start, end, text } = segment
  const { chapterIndex } = book.value
  range.value = { chapterIndex, start, end, cursor: start }
  // 片段开始即保存，不依赖页面关闭时仍可完成写入。逐词回调只带动画面。
  book.value = { ...book.value, offset: start, listening: true, lastReadAt: Date.now() }
  void savePosition(book.value)
  const speech = new SpeechSynthesisUtterance(text)
  utterance = speech
  speech.voice = selectedVoice.value!
  speech.lang = selectedVoice.value!.lang
  speech.rate = settings.value.rate
  speech.pitch = settings.value.pitch
  speech.onboundary = (event) => {
    if (utterance !== speech || start < 0 || !range.value) return
    const cursor = start + event.charIndex
    if (cursor > range.value.cursor && cursor < end) range.value = { chapterIndex, start, end, cursor }
  }
  speech.onpause = () => {
    if (utterance === speech) state.value = 'paused'
  }
  speech.onend = () => {
    if (utterance !== speech) return
    utterance = null
    // 某些系统将 pause 当作 cancel，继续时需重播当前片段，不能跳至下一句。
    if (state.value !== 'playing') return
    if (segmentIndex.value + 1 < segments.length) {
      segmentIndex.value += 1
      speakSegment()
    } else finishChapter()
  }
  speech.onerror = (event) => {
    if (utterance !== speech) return
    utterance = null
    if (state.value === 'paused') return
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
  const chapterIndex = book.value.chapterIndex + 1
  book.value = { ...book.value, chapterIndex, chapterTitle: chapters[chapterIndex].title, offset: -1 }
  prepareChapter()
  speakSegment()
}

function start(novel: StoredNovel, offset = novel.book.offset ?? -1, exact = false) {
  initialize()
  clear()
  book.value = { ...toRaw(novel.book) }
  chapters = toRaw(novel.chapters)
  prepareChapter(offset, exact || (!!novel.book.listening && offset === novel.book.offset))
  state.value = 'playing'
  speakSegment()
}

function toggle() {
  if (!book.value || state.value === 'loading') return
  if (state.value === 'playing') {
    state.value = 'paused'
    synthesis?.pause()
    return
  }
  if (availabilityError.value) {
    fail(availabilityError.value)
    return
  }
  error.value = ''
  if (state.value === 'paused' && utterance && synthesis?.speaking && synthesis.paused) {
    state.value = 'playing'
    synthesis.resume()
    return
  }
  if (utterance) cancelCurrent()
  if (state.value === 'ended') prepareChapter()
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
    if (wasPlaying) speakSegment()
  }
  return result
}

function currentNovel(id: string): StoredNovel | null {
  return book.value?.id === id ? { book: { ...book.value }, chapters } : null
}

const player = {
  supported: readonly(supported), voices: readonly(voices), settings: readonly(settings), settingsError: readonly(settingsError),
  state: readonly(state), book: readonly(book), range: readonly(range), segmentIndex: readonly(segmentIndex), segmentCount: readonly(segmentCount),
  error: readonly(error), availabilityError,
  initialize, dispose, start, toggle, stop, clear, clearBook, currentNovel, saveSettings,
}

export function useSpeechPlayer() { return player }

if (import.meta.hot) import.meta.hot.dispose(dispose)
