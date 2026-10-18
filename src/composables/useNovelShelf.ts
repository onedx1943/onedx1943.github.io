import { onMounted, onUnmounted, ref, watch } from 'vue'
import { listNovels } from '../services/novelStorage'
import type { NovelBook } from '../types/novel'
import { useSpeechPlayer } from './useSpeechPlayer'

export function useNovelShelf() {
  const books = ref<NovelBook[]>([])
  const loading = ref(true)
  const error = ref('')
  let request = 0

  async function refresh() {
    const current = ++request
    loading.value = true
    error.value = ''
    try {
      const result = await listNovels()
      if (current === request) books.value = result
    } catch (cause) {
      if (current === request) error.value = cause instanceof Error ? cause.message : '读取书架失败，请重试。'
    } finally {
      if (current === request) loading.value = false
    }
  }

  onMounted(refresh)
  watch(useSpeechPlayer().book, (book) => {
    if (!book) return
    books.value = books.value.map((item) => item.id === book.id ? { ...book } : item)
      .sort((a, b) => (b.lastReadAt ?? b.importedAt) - (a.lastReadAt ?? a.importedAt))
  })
  onUnmounted(() => { request += 1 })
  return { books, loading, error, refresh }
}
