import { computed, readonly, ref, shallowRef, toRaw } from 'vue'
import { DEFAULT_LISTENING_SETTINGS, isTinyVoice, loadListeningSettings, saveListeningSettings } from '../services/listeningSettings'
import type { ListeningSettings } from '../services/listeningSettings'
import { markNovelFinished, NOVEL_FINISHED_EVENT, updateNovelProgress } from '../services/novelStorage'
import { getReadingProgress } from '../services/readerLayout'
import { setListeningActivity as recordListeningActivity } from '../services/readingActivity'
import { chapterSpeechSegments, speechStartIndex, type SpeechSegment } from '../services/speechText'
import { createTinyPlayer } from '../services/tinyVoice'
import { useVoicePack, voiceSupported } from './useVoicePack'
import type { NovelBook, NovelChapter, StoredNovel } from '../types/novel'

type SpeechState = 'idle' | 'playing' | 'paused' | 'loading' | 'ended' | 'error'
const supported = ref(false)
const voices = shallowRef<SpeechSynthesisVoice[]>([])
const settings = ref<ListeningSettings>({ ...DEFAULT_LISTENING_SETTINGS })
const tiny = createTinyPlayer()
const useTiny = computed(() => isTinyVoice(settings.value.voiceURI))
const preparing = ref(false)
const speaking = ref(false)
const settingsError = ref('')
const state = ref<SpeechState>('idle')
const book = shallowRef<NovelBook | null>(null)
const range = shallowRef<{ chapterIndex: number; start: number; end: number; cursor: number } | null>(null)
const segmentIndex = ref(0)
const segmentCount = ref(0)
const error = ref('')
const sleepTimer = ref<number | 'chapter'>(0)
const remainingSeconds = ref(0)
let deadline = 0
let timerId: number | undefined
let synthesis: SpeechSynthesis | null = null
let utterance: SpeechSynthesisUtterance | null = null
let chapters: NovelChapter[] = []
let segments: SpeechSegment[] = []
let initialized = false

// 播放请求会早于实际发声。声波与听书计时共用起止事件。
function setListeningActivity(current: NovelBook | null) {
  speaking.value = current !== null
  recordListeningActivity(current)
}

function systemVoice(uri: string) {
  return uri ? voices.value.find(voice => voice.voiceURI === uri) : voices.value[0]
}

const selectedVoice = computed(() => systemVoice(settings.value.voiceURI))
const availabilityError = computed(() => {
  if (useTiny.value) return useVoicePack(settings.value.voiceURI).problem
  if (!supported.value || !voices.value.length) return voiceSupported
    ? '未找到本机中文语音，可在听书设置中下载内置语音包。'
    : '未找到本机中文语音，请在系统中安装中文语音或切换浏览器。'
  if (!selectedVoice.value) return '已保存的人声当前不可用，请在听书设置中重新选择。'
  return ''
})

function refreshVoices() {
  voices.value = synthesis?.getVoices().filter((voice) => /^(zh|cmn)(?:[-_]|$)/i.test(voice.lang) && voice.localService) ?? []
}

// 暂停不改变到期时间。后台计时器可能延迟，发声及切回前台时也要核对。
function checkTimer() {
  window.clearTimeout(timerId)
  if (!deadline) return
  const ms = deadline - Date.now()
  if (ms <= 0) {
    setSleepTimer(0)
    if (state.value === 'playing') suspend()
    return
  }
  remainingSeconds.value = Math.ceil(ms / 1000)
  timerId = window.setTimeout(checkTimer, ms % 1000 || 1000)
}

function setSleepTimer(value: number | 'chapter') {
  sleepTimer.value = value
  deadline = typeof value === 'number' && value > 0 ? Date.now() + value * 60000 : 0
  remainingSeconds.value = 0
  checkTimer()
}

function onNovelFinished(event: Event) {
  const finished = (event as CustomEvent<NovelBook>).detail
  const current = book.value
  if (current && !current.finished && current.id === finished.id && current.importedAt === finished.importedAt
    && current.contentRevision === finished.contentRevision) {
    book.value = { ...current, finished: true }
  }
}

function initialize() {
  if (initialized) return
  initialized = true
  const loaded = loadListeningSettings()
  if (loaded.ok) settings.value = loaded.value
  else settingsError.value = loaded.error
  if (useTiny.value) void useVoicePack(settings.value.voiceURI).prepare()
  supported.value = !!window.speechSynthesis && !!window.SpeechSynthesisUtterance
  if (supported.value) {
    synthesis = window.speechSynthesis
    refreshVoices()
    synthesis.addEventListener('voiceschanged', refreshVoices)
  }
  window.addEventListener('pagehide', suspend)
  window.addEventListener('pageshow', checkPlayback)
  window.addEventListener(NOVEL_FINISHED_EVENT, onNovelFinished)
  document.addEventListener('visibilitychange', checkPlayback)
}

function cancelCurrent() {
  preparing.value = false
  tiny.stop()
  // cancel 可能迟到触发 end/error；旧回调不得推进新的章节。
  if (utterance) {
    utterance.onstart = null
    utterance.onresume = null
    utterance.onend = null
    utterance.onerror = null
    utterance.onboundary = null
    utterance.onpause = null
  }
  utterance = null
  setListeningActivity(null)
  synthesis?.cancel()
}

function suspend() {
  if (useTiny.value) {
    if (state.value === 'playing') {
      preparing.value = false
      tiny.pause(toggle)
      setListeningActivity(null)
      state.value = 'paused'
    }
    return
  }
  if (state.value === 'playing' || state.value === 'paused') {
    cancelCurrent()
    state.value = 'paused'
  }
}

function checkPlayback() {
  checkTimer()
  if (document.visibilityState !== 'visible') return
  refreshVoices()
  // 部分手机切回前台时已丢失朗读任务，也不再补发 error 或 end。
  if (state.value !== 'playing') return
  if (useTiny.value) tiny.checkPlayback()
  else if (synthesis?.paused || (!synthesis?.speaking && !synthesis?.pending)) suspend()
}

function stop() {
  setSleepTimer(0)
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
  window.removeEventListener('pageshow', checkPlayback)
  window.removeEventListener(NOVEL_FINISHED_EVENT, onNovelFinished)
  document.removeEventListener('visibilitychange', checkPlayback)
  synthesis = null
  initialized = false
}

function fail(message: string) {
  preparing.value = false
  tiny.stop()
  setListeningActivity(null)
  state.value = 'error'
  error.value = message
}

function speechError(code: string): string {
  if (code === 'not-allowed') return '浏览器阻止了朗读，请点击播放重试。'
  if (code === 'voice-unavailable' || code === 'language-unavailable') return '所选中文人声不可用，请在听书设置中重新选择。'
  if (code === 'audio-busy' || code === 'audio-hardware') return '音频设备暂不可用，请检查输出设备后重试。'
  if (code === 'canceled' || code === 'interrupted') return '听书被中断，请点击播放重试。'
  return '语音朗读失败，请检查系统语音或在设置中更换人声后重试。'
}

function createSpeech(text: string, voice: SpeechSynthesisVoice, options: ListeningSettings) {
  const speech = new SpeechSynthesisUtterance(text)
  speech.voice = voice
  speech.lang = voice.lang
  speech.rate = options.rate
  speech.pitch = options.pitch
  return speech
}

function previewSystemVoice(text: string, options: ListeningSettings, finish: (error?: string) => void) {
  const voice = systemVoice(options.voiceURI)
  if (!synthesis || !voice || state.value === 'playing' || state.value === 'loading') return
  // 系统只有一个朗读队列。释放暂停的正文，续听时仍从该片段开始。
  if (utterance) cancelCurrent()
  const speech = createSpeech(text, voice, options)
  speech.onend = () => finish()
  speech.onerror = event => finish(speechError(event.error))
  try {
    synthesis.resume()
    synthesis.speak(speech)
  } catch {
    finish('无法试听，请检查本机中文人声。')
    return
  }
  return () => {
    speech.onend = speech.onerror = null
    synthesis?.cancel()
  }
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
      contentRevision: current.contentRevision,
      offset: current.offset,
      progress: current.progress,
      content: chapters[current.chapterIndex].content,
      listening: true,
    })
  } catch (cause) {
    if (book.value !== current || (cause instanceof DOMException && cause.name === 'AbortError')) return
    cancelCurrent()
    fail(cause instanceof Error ? cause.message : '听书进度保存失败，请点击播放重试。')
  }
}

function locateSegment({ start, end }: SpeechSegment) {
  const current = book.value!
  range.value = { chapterIndex: current.chapterIndex, start, end, cursor: start }
  // 片段开始即保存，不依赖页面关闭时仍可完成写入。逐词回调只带动画面。
  const progress = getReadingProgress(chapters, { chapterIndex: current.chapterIndex, offset: start })
  book.value = { ...current, offset: start, progress, listening: true, lastReadAt: Date.now() }
  void savePosition(book.value)
}

function finishSegment() {
  setListeningActivity(null)
  // 部分系统暂停也触发 end，继续时需重播当前片段。
  if (state.value !== 'playing') return
  if (segmentIndex.value + 1 < segments.length) {
    segmentIndex.value += 1
    speakSegment()
  } else finishChapter()
}

function speakSegment() {
  checkTimer()
  if (!book.value || state.value !== 'playing') return
  if (availabilityError.value) {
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
  if (useTiny.value) {
    tiny.play(segments, segmentIndex.value, settings.value, {
      preparing: waiting => {
        setListeningActivity(null)
        preparing.value = waiting
      },
      allowed: () => {
        if (deadline && Date.now() >= deadline) checkTimer()
        return state.value === 'playing'
      },
      started: index => {
        preparing.value = false
        segmentIndex.value = index
        locateSegment(segments[index])
        setListeningActivity(book.value)
      },
      ended: finishChapter,
      interrupted: suspend,
      failed: fail,
    }, chapters[chapterIndex + 1]?.title.trim())
    return
  }
  if (!synthesis) return
  locateSegment(segment)
  const speech = createSpeech(text, selectedVoice.value!, settings.value)
  utterance = speech
  speech.onstart = speech.onresume = () => {
    if (utterance !== speech) return
    checkTimer()
    if (state.value === 'playing') setListeningActivity(book.value)
    else if (utterance === speech) suspend()
  }
  speech.onboundary = (event) => {
    if (utterance !== speech || start < 0 || !range.value) return
    if (deadline && Date.now() >= deadline) { checkTimer(); return }
    const cursor = start + event.charIndex
    if (cursor > range.value.cursor && cursor < end) range.value = { chapterIndex, start, end, cursor }
  }
  speech.onpause = () => {
    if (utterance !== speech) return
    setListeningActivity(null)
    state.value = 'paused'
  }
  speech.onend = () => {
    if (utterance !== speech) return
    utterance = null
    finishSegment()
  }
  speech.onerror = (event) => {
    if (utterance !== speech) return
    setListeningActivity(null)
    utterance = null
    if (state.value === 'paused') return
    fail(speechError(event.error))
  }
  try {
    synthesis.resume()
    synthesis.speak(speech)
  } catch {
    setListeningActivity(null)
    utterance = null
    fail('无法开始朗读，请点击播放重试，或在设置中检查本机中文人声。')
  }
}

function finishChapter() {
  if (!book.value || state.value !== 'playing') return
  setListeningActivity(null)
  preparing.value = false
  if (book.value.chapterIndex + 1 >= chapters.length) {
    tiny.stop()
    setSleepTimer(0)
    state.value = 'ended'
    // 完读单独落库，避免读者立刻回翻时取消末句的写入。
    const current = book.value
    void markNovelFinished(current).catch(cause => {
      if (book.value === current) fail(cause instanceof Error ? cause.message : '读完状态保存失败，请重试。')
    })
    return
  }
  const chapterIndex = book.value.chapterIndex + 1
  book.value = { ...book.value, chapterIndex, chapterTitle: chapters[chapterIndex].title, offset: -1 }
  prepareChapter()
  if (sleepTimer.value === 'chapter') {
    tiny.stop()
    setSleepTimer(0)
    state.value = 'paused'
    locateSegment(segments[segmentIndex.value])
    return
  }
  speakSegment()
}

function start(novel: StoredNovel, offset = novel.book.offset ?? -1, exact = false) {
  initialize()
  if (book.value?.id === novel.book.id && book.value.importedAt === novel.book.importedAt) cancelCurrent()
  else clear()
  error.value = ''
  // 从新位置起听时，首句合成期间沿用指定位置，避免页面跟随旧朗读光标。
  range.value = null
  book.value = { ...toRaw(novel.book), offset }
  chapters = toRaw(novel.chapters)
  prepareChapter(offset, exact || (!!novel.book.listening && offset === novel.book.offset))
  state.value = 'playing'
  speakSegment()
}

function toggle() {
  if (!book.value || state.value === 'loading') return
  if (state.value === 'playing') {
    if (useTiny.value) { suspend(); return }
    setListeningActivity(null)
    state.value = 'paused'
    synthesis?.pause()
    return
  }
  checkTimer()
  if (availabilityError.value) {
    fail(availabilityError.value)
    return
  }
  error.value = ''
  if (state.value === 'paused' && utterance && synthesis?.speaking && synthesis.paused) {
    state.value = 'playing'
    synthesis.resume()
    if (synthesis.speaking && !synthesis.paused) setListeningActivity(book.value)
    return
  }
  if (utterance) cancelCurrent()
  if (state.value === 'ended') prepareChapter()
  state.value = 'playing'
  speakSegment()
}

function changeChapter(direction: -1 | 1) {
  const current = book.value
  if (!current || (state.value !== 'playing' && state.value !== 'paused')) return
  const chapterIndex = current.chapterIndex + direction
  if (!chapters[chapterIndex]) return
  cancelCurrent()
  book.value = { ...current, chapterIndex, chapterTitle: chapters[chapterIndex].title, offset: -1 }
  prepareChapter()
  if (state.value === 'playing') speakSegment()
  else if (segments.length) locateSegment(segments[segmentIndex.value])
}

function saveSettings(value: ListeningSettings) {
  if (isTinyVoice(value.voiceURI)) {
    const problem = useVoicePack(value.voiceURI).problem
    if (problem) return { ok: false as const, error: problem }
  } else if (value.voiceURI && !voices.value.some((voice) => voice.voiceURI === value.voiceURI)) {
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
  sleepTimer: readonly(sleepTimer), remainingSeconds: readonly(remainingSeconds), setSleepTimer,
  error: readonly(error), availabilityError, preparing: readonly(preparing), speaking: readonly(speaking),
  initialize, dispose, start, toggle, clear, clearBook, currentNovel, saveSettings, changeChapter, previewSystemVoice,
}

export function useSpeechPlayer() { return player }

if (import.meta.hot) import.meta.hot.dispose(dispose)
