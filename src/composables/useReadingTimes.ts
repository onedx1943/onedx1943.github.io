import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { readingTimes } from '../services/readingActivity'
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
  const result = shallowRef<Awaited<ReturnType<typeof readingTimes>>>()
  const error = ref('')
  const loaded = computed(() => !!result.value)

  function timeFor(book: NovelBook) {
    const time = result.value?.times.get(book.id)
    return time?.importedAt === book.importedAt ? time : undefined
  }

  function calendarFor(books: NovelBook[]) {
    if (!result.value) return
    const { today, monday } = result.value
    const year = today.getFullYear()
    const month = today.getMonth()
    const days = new Map<number, number>()
    for (const book of books) {
      if (book.lastReadAt === null) continue
      timeFor(book)?.days?.forEach((ms, day) => days.set(day, (days.get(day) ?? 0) + ms))
    }
    function period(start: number, length: number) {
      const values = Array.from({ length }, (_, i) => days.get(new Date(year, month, start + i).getTime()) ?? 0)
      const minutes = Math.floor(values.reduce((sum, ms) => sum + ms, 0) / 60000)
      return { values, hours: Math.floor(minutes / 60), minutes: minutes % 60 }
    }
    return {
      month: month + 1,
      monthly: period(1, new Date(year, month + 1, 0).getDate()),
      weekly: period(monday, 7),
    }
  }

  async function refresh() {
    try {
      result.value = await readingTimes(bookId?.())
      error.value = result.value.saveFailed ? '部分听读时长未能保存。' : ''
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

  if (!bookId) {
    let midnight: number
    function schedule() {
      window.clearTimeout(midnight)
      midnight = window.setTimeout(() => {
        void refresh()
        schedule()
      }, new Date().setHours(24, 0, 0, 0) - Date.now())
    }
    function resume() {
      if (document.hidden) return
      void refresh()
      schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', resume)
    onUnmounted(() => {
      window.clearTimeout(midnight)
      document.removeEventListener('visibilitychange', resume)
    })
  }

  return { timeFor, loaded, error, calendarFor, refresh }
}
