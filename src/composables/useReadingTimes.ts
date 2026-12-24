import { ref, shallowRef, watch } from 'vue'
import { readingTimes, type ReadingTime } from '../services/readingActivity'
import type { NovelBook } from '../types/novel'
import { useSpeechPlayer } from './useSpeechPlayer'

export function duration(ms: number) {
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.floor(ms / 1000) % 60
  if (minutes >= 60) return `${Math.floor(minutes / 60)}小时${minutes % 60 ? (minutes % 60) + '分' : ''}`
  if (minutes) return `${minutes}分${seconds ? seconds + '秒' : '钟'}`
  return `${seconds}秒`
}

export function useReadingTimes(bookId?: () => string) {
  const player = useSpeechPlayer()
  const times = shallowRef(new Map<string, ReadingTime>())
  const error = ref('')
  const loaded = ref(false)

  function timeFor(book: NovelBook) {
    const time = times.value.get(book.id)
    return time?.importedAt === book.importedAt ? time : undefined
  }

  async function refresh() {
    try {
      const result = await readingTimes(bookId?.())
      times.value = result.times
      loaded.value = true
      error.value = result.saveFailed ? '部分听读时长未能保存。' : ''
    } catch {
      error.value = '暂时无法读取听读时长，请稍后重试。'
    }
  }

  const playback = () => !bookId || player.book.value?.id === bookId() ? player.state.value : 'idle'
  watch([() => bookId?.(), playback], ([, state], _, onCleanup) => {
    void refresh()
    if (state === 'playing') {
      const timer = window.setInterval(refresh, 5000)
      onCleanup(() => window.clearInterval(timer))
    }
  }, { immediate: true })

  return { timeFor, loaded, error }
}
