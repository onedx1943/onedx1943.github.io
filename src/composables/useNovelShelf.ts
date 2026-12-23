import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { cancelClosing, shelfReady } from '../services/bookOpening'
import { getNovel, listNovels, NOVEL_CONTENTS_CLEARED_EVENT, NOVEL_FINISHED_EVENT } from '../services/novelStorage'
import type { NovelBook, ShelfBook } from '../types/novel'
import { useSpeechPlayer } from './useSpeechPlayer'
import { getReadingProgress } from '../services/readerLayout'

export function useNovelShelf() {
  const books = ref<ShelfBook[]>([])
  const loading = ref(true)
  const error = ref('')
  let request = 0
  const currentBook = computed(() => books.value.find(book => book.lastReadAt !== null && !book.finished))
  const legacyProgress = ref<number>()

  // 旧摘要不含比例。只读续读书的正文，补算时不能刷新最近阅读时间。
  watch(currentBook, async (book, _, onCleanup) => {
    legacyProgress.value = undefined
    if (!book?.contentSaved || book.progress !== undefined) return
    let active = true
    onCleanup(() => { active = false })
    try {
      const saved = await getNovel(book.id)
      if (active && saved?.chapters.length && saved.book.importedAt === book.importedAt &&
        saved.book.contentRevision === book.contentRevision) {
        legacyProgress.value = getReadingProgress(saved.chapters, saved.book)
      }
    } catch {
      // 正文恢复流程负责显示读取错误，书架仍可正常浏览。
    }
  })
  const progress = computed(() => currentBook.value?.progress ?? legacyProgress.value)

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
  return { books, currentBook, progress, loading, error, refresh }
}
