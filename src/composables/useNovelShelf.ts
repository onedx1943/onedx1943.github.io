import { onMounted, onUnmounted, ref, watch } from 'vue'
import { cancelClosing, shelfReady } from '../services/bookOpening'
import { listNovels, NOVEL_CONTENTS_CLEARED_EVENT, NOVEL_FINISHED_EVENT } from '../services/novelStorage'
import type { NovelBook, ShelfBook } from '../types/novel'
import { useSpeechPlayer } from './useSpeechPlayer'

export function useNovelShelf() {
  const books = ref<ShelfBook[]>([])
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

  function onFinished(event: Event) {
    const { id, importedAt, contentRevision } = (event as CustomEvent<NovelBook>).detail
    const item = books.value.find(book => book.id === id && book.importedAt === importedAt && book.contentRevision === contentRevision)
    if (item) item.finished = true
  }

  onMounted(refresh)
  watch(loading, busy => { if (!busy) shelfReady() }, { flush: 'post' })
  window.addEventListener(NOVEL_FINISHED_EVENT, onFinished)
  window.addEventListener(NOVEL_CONTENTS_CLEARED_EVENT, refresh)
  watch(useSpeechPlayer().book, (book) => {
    if (!book) return
    books.value = books.value.map(item => item.id === book.id && item.importedAt === book.importedAt
      && item.contentRevision === book.contentRevision ? { ...item, ...book, finished: item.finished || book.finished } : item)
      .sort((a, b) => (b.lastReadAt ?? b.importedAt) - (a.lastReadAt ?? a.importedAt))
  })
  onUnmounted(() => {
    cancelClosing()
    request += 1
    window.removeEventListener(NOVEL_FINISHED_EVENT, onFinished)
    window.removeEventListener(NOVEL_CONTENTS_CLEARED_EVENT, refresh)
  })
  return { books, loading, error, refresh }
}
