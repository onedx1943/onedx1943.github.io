import { onUnmounted, ref, watch } from 'vue'
import { getNovel, NOVEL_CONTENTS_CLEARED_EVENT, updateNovelProgress } from '../services/novelStorage'
import type { StoredNovel } from '../types/novel'
import { useSpeechPlayer } from './useSpeechPlayer'

export function useNovelReader(bookId: () => string) {
  const player = useSpeechPlayer()
  const novel = ref<StoredNovel | null>(null)
  const loading = ref(true)
  const error = ref('')
  const saving = ref(false)
  const saveError = ref('')
  let request = 0

  async function load() {
    const current = ++request
    loading.value = true
    error.value = ''
    saveError.value = ''
    saving.value = false
    novel.value = null
    try {
      const id = bookId()
      if (player.book.value && player.book.value.id !== id) player.clear()
      const result = player.currentNovel(id) ?? await getNovel(id)
      if (current !== request) return
      if (!result) {
        error.value = '没有找到这本书，可能已从书架移除。'
        return
      }
      novel.value = result
      if (result.chapters.length && !player.currentNovel(id)) await saveProgress(current)
    } catch (cause) {
      if (current === request) error.value = cause instanceof Error ? cause.message : '打开书籍失败，请重试。'
    } finally {
      if (current === request) loading.value = false
    }
  }

  async function saveProgress(current = request) {
    const value = novel.value
    if (!value || !value.chapters.length || saving.value) return
    saving.value = true
    saveError.value = ''
    try {
      const updated = await updateNovelProgress(value.book.id, value.book.chapterIndex, value.chapters[value.book.chapterIndex]!.title, { importedAt: value.book.importedAt })
      if (current === request) value.book = updated
    } catch (cause) {
      if (current === request) saveError.value = cause instanceof Error ? cause.message : '阅读进度未保存，请重试。'
    } finally {
      if (current === request) saving.value = false
    }
  }

  function selectChapter(index: number) {
    const value = novel.value
    if (!value || saving.value || index === value.book.chapterIndex || index < 0 || index >= value.chapters.length) return
    player.clear()
    value.book = { ...value.book, chapterIndex: index, chapterTitle: value.chapters[index]!.title }
    void saveProgress()
  }

  watch(bookId, load, { immediate: true })
  watch(player.book, (book) => {
    if (book && novel.value?.book.id === book.id) novel.value.book = { ...book }
  })
  function onContentsCleared() {
    if (novel.value?.book.source.kind !== 'local') void load()
  }
  window.addEventListener(NOVEL_CONTENTS_CLEARED_EVENT, onContentsCleared)
  onUnmounted(() => {
    request += 1
    window.removeEventListener(NOVEL_CONTENTS_CLEARED_EVENT, onContentsCleared)
  })
  return { novel, loading, error, saving, saveError, load, selectChapter, retrySave: () => saveProgress() }
}
