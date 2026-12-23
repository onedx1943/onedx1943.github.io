import { computed, onUnmounted, ref, watch } from 'vue'
import { getNovel, markNovelFinished, NOVEL_CONTENTS_CLEARED_EVENT, updateNovelProgress } from '../services/novelStorage'
import { getReadingProgress } from '../services/readerLayout'
import type { StoredNovel } from '../types/novel'
import { useSpeechPlayer } from './useSpeechPlayer'

export function useNovelReader(bookId: () => string, onMissing: () => void) {
  const player = useSpeechPlayer()
  const novel = ref<StoredNovel | null>(null)
  const loading = ref(true)
  const error = ref('')
  const saving = ref(false)
  const saveError = ref('')
  const finishError = ref('')
  let finishing = false
  const following = ref(true)
  const listening = computed(() => !!novel.value && player.book.value?.id === novel.value.book.id)
  let request = 0
  let write = 0

  async function load() {
    const current = ++request
    loading.value = true
    error.value = ''
    saveError.value = ''
    finishError.value = ''
    finishing = false
    saving.value = false
    following.value = true
    novel.value = null
    try {
      const id = bookId()
      if (player.book.value && player.book.value.id !== id) player.clear()
      const result = player.currentNovel(id) ?? await getNovel(id)
      if (current !== request) return
      if (!result) {
        error.value = '没有找到这本书，可能已从书架移除。'
        onMissing()
        return
      }
      novel.value = result
      if (result.chapters.length && !listening.value) await saveProgress()
    } catch (cause) {
      if (current === request) error.value = cause instanceof Error ? cause.message : '打开书籍失败，请重试。'
    } finally {
      if (current === request) loading.value = false
    }
  }

  async function saveProgress() {
    const value = novel.value
    if (!value || !value.chapters.length || listening.value) return
    const { book } = value
    const chapter = value.chapters[book.chapterIndex]!
    book.progress = getReadingProgress(value.chapters, book)
    const current = ++write
    saving.value = true
    saveError.value = ''
    try {
      await updateNovelProgress(book.id, book.chapterIndex, chapter.title, {
        importedAt: book.importedAt, contentRevision: book.contentRevision, offset: book.offset,
        progress: book.progress, listening: book.listening, content: chapter.content,
      })
    } catch (cause) {
      if (current === write && value === novel.value && !(cause instanceof DOMException && cause.name === 'AbortError')) {
        saveError.value = cause instanceof Error ? cause.message : '阅读进度未保存，请重试。'
      }
    } finally {
      if (current === write && value === novel.value) saving.value = false
    }
  }

  // 读完和翻页分开提交，连续回翻或暂停时浏览末页也不会覆盖续听位置。
  async function finish() {
    const value = novel.value
    if (!value || value.book.finished || finishing) return
    finishing = true
    finishError.value = ''
    try {
      await markNovelFinished(value.book)
      if (value === novel.value) value.book.finished = true
    } catch {
      if (value === novel.value) finishError.value = '读完状态未保存。'
    } finally {
      if (value === novel.value) finishing = false
    }
  }

  function move(index: number, offset = -1) {
    const value = novel.value
    const chapter = value?.chapters[index]
    if (!value || !chapter) return
    // 听书和暂停时翻阅其他内容，仅移动视图，续读位置仍属于播放器。
    if (listening.value && player.state.value === 'ended') player.clear()
    following.value = !listening.value
    if (value.book.chapterIndex === index && value.book.offset === offset) return
    value.book = { ...value.book, chapterIndex: index, chapterTitle: chapter.title, offset, listening: false }
    if (!listening.value) void saveProgress()
  }

  function follow() {
    following.value = true
    if (novel.value && player.book.value?.id === novel.value.book.id) novel.value.book = { ...player.book.value }
  }

  watch(bookId, load, { immediate: true })
  watch(player.book, (book, previous) => {
    if (!novel.value) return
    if (!book && previous?.id === novel.value.book.id && !following.value) {
      novel.value.book = { ...previous }
      following.value = true
    } else if (book?.id === novel.value.book.id) {
      if (following.value) novel.value.book = { ...book }
      else if (book.finished) novel.value.book.finished = true
    }
  })
  function onContentsCleared() {
    if (novel.value?.book.source.kind !== 'local') void load()
  }
  window.addEventListener(NOVEL_CONTENTS_CLEARED_EVENT, onContentsCleared)
  onUnmounted(() => {
    request += 1
    window.removeEventListener(NOVEL_CONTENTS_CLEARED_EVENT, onContentsCleared)
  })
  return { novel, loading, error, saving, saveError: computed(() => finishError.value || saveError.value),
    load, move, finish, following, follow, retrySave: () => finishError.value ? finish() : saveProgress() }
}
