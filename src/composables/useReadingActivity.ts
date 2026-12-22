import { onUnmounted, watch } from 'vue'
import { setReadingActivity } from '../services/readingActivity'
import type { NovelBook } from '../types/novel'

export function useReadingActivity(book: () => NovelBook | null | undefined) {
  const sync = () => setReadingActivity(document.hidden ? null : book() ?? null)
  const stop = () => setReadingActivity(null)
  watch(book, sync, { immediate: true })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', sync)
  onUnmounted(() => {
    stop()
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('pagehide', stop)
    window.removeEventListener('pageshow', sync)
  })
}
