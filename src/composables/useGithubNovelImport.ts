import { onBeforeUnmount, ref } from 'vue'
import { DEFAULT_NOVEL_API, downloadGithubNovel, downloadGithubNovelCover, loadGithubNovelDirectory } from '../services/githubNovels'
import type { GithubNovelDirectory, GithubNovelEntry } from '../services/githubNovels'
import { decodeNovelText, parseNovelText } from '../services/novelParser'
import { checkNovelName, DuplicateNovelError, getNovelCacheRevision, saveNovel } from '../services/novelStorage'
import type { NovelBook } from '../types/novel'

export interface ImportItem extends GithubNovelEntry {
  directoryLabel: string
  stage: 'waiting' | 'downloading' | 'importing' | 'saved' | 'skipped' | 'downloadFailed' | 'importFailed'
  received: number
  error: string
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function useGithubNovelImport(imported: (book: NovelBook) => void) {
  const directory = ref<GithubNovelDirectory>()
  const address = ref(DEFAULT_NOVEL_API)
  const loading = ref(false)
  const loadError = ref('')
  const selection = ref<ImportItem[]>([])
  const queue = ref<ImportItem[]>([])
  const importing = ref(false)
  const controller = new AbortController()
  const { signal } = controller
  onBeforeUnmount(() => controller.abort())

  async function load(url: string) {
    if (loading.value) return
    address.value = url
    loadError.value = ''
    loading.value = true
    try {
      const loaded = await loadGithubNovelDirectory(url, signal)
      directory.value = loaded
      address.value = loaded.apiUrl
      return true
    } catch (cause) {
      if (!signal.aborted) loadError.value = cause instanceof Error ? cause.message : '目录加载失败，请重试。'
    } finally {
      loading.value = false
    }
    return false
  }

  function select(entry: GithubNovelEntry, checked: boolean) {
    if (!checked) {
      selection.value = selection.value.filter(file => file.apiUrl !== entry.apiUrl)
    } else {
      selection.value.push({
        ...entry, directoryLabel: directory.value!.label, stage: 'waiting', received: 0, error: '',
      })
    }
  }

  async function run() {
    if (importing.value || !selection.value.length) return
    const revision = getNovelCacheRevision()
    importing.value = true
    // 队列保留本次所有结果，核对清单只留下可重新导入的失败项。
    queue.value = [...selection.value]
    for (const file of queue.value) {
      file.stage = 'waiting'
      file.received = 0
      file.error = ''
    }
    try {
      for (const file of queue.value) {
        if (signal.aborted) break
        try {
          await checkNovelName(file.name)
          if (signal.aborted) break
          file.stage = 'downloading'
          if (file.size > 100 * 1024 * 1024) throw new Error('GitHub Contents API 不支持超过 100 MB 的文件。')
          const buffer = await downloadGithubNovel(file.apiUrl, signal, received => { file.received = received })
          if (signal.aborted) break
          file.stage = 'importing'
          const chapters = parseNovelText(decodeNovelText(buffer))
          const cover = await downloadGithubNovelCover(file.apiUrl, signal)
          if (signal.aborted) break
          const book = await saveNovel(file.name, { kind: 'github', apiUrl: file.apiUrl }, chapters, cover, revision)
          if (signal.aborted) break
          file.stage = 'saved'
          imported(book)
        } catch (cause) {
          if (signal.aborted) break
          if (cause instanceof DuplicateNovelError) file.stage = 'skipped'
          else {
            file.stage = file.stage === 'downloading' ? 'downloadFailed' : 'importFailed'
            file.error = cause instanceof Error ? cause.message : '请稍后重试。'
          }
        }
      }
      selection.value = queue.value.filter(file => file.error)
    } finally {
      importing.value = false
    }
  }

  return { directory, address, loading, loadError, load, selection, select, queue, importing, run }
}
