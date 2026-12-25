import type { NovelBook, NovelChapter, NovelSource, ShelfBook, StoredNovel } from '../types/novel'
import { getReadingProgress, paginationKey } from './readerLayout'

const DATABASE_NAME = 'onedx-novels-v1'
export const NOVEL_CONTENTS_CLEARED_EVENT = 'onedx:novel-contents-cleared'
export const NOVEL_FINISHED_EVENT = 'onedx:novel-finished'
let cacheRevision = 0

export function getNovelCacheRevision(): number {
  return cacheRevision
}

interface NovelContentRecord {
  id: string
  chapters: NovelChapter[]
}

function storageError(error: unknown): Error {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return new Error('浏览器存储空间不足，请删除不再需要的书籍后重试。')
  }
  return new Error('无法访问小说存储，请检查浏览器是否允许此网站保存数据后重试。')
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false
    try {
      const request = indexedDB.open(DATABASE_NAME, 2)
      request.onupgradeneeded = (event) => {
        const database = request.result
        if (event.oldVersion === 0) {
          database.createObjectStore('books', { keyPath: 'id' })
          database.createObjectStore('contents', { keyPath: 'id' })
        }
        database.createObjectStore('bookmarks', { keyPath: 'id' })
        database.createObjectStore('activity', { keyPath: 'id' })
      }
      request.onblocked = () => {
        settled = true
        reject(new Error('小说存储正在被其他页面使用，请关闭其他本站页面后重试。'))
      }
      request.onerror = () => {
        settled = true
        reject(storageError(request.error))
      }
      request.onsuccess = () => {
        const database = request.result
        if (settled) {
          database.close()
          return
        }
        settled = true
        database.onversionchange = () => database.close()
        resolve(database)
      }
    } catch (error) {
      reject(storageError(error))
    }
  })
}

export async function transact<T>(
  stores: string[],
  mode: IDBTransactionMode,
  action: (transaction: IDBTransaction, setResult: (value: T) => void, fail: (error: Error) => void) => void,
): Promise<T> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    let result: T
    let failure: Error | undefined
    try {
      const transaction = database.transaction(stores, mode)
      transaction.oncomplete = () => {
        database.close()
        resolve(result)
      }
      transaction.onabort = () => {
        database.close()
        reject(failure ?? storageError(transaction.error))
      }
      const fail = (error: Error) => {
        failure = error
        transaction.abort()
      }
      try {
        action(transaction, (value) => { result = value }, fail)
      } catch (error) {
        fail(storageError(error))
      }
    } catch (error) {
      database.close()
      reject(storageError(error))
    }
  })
}

export function listNovels(): Promise<ShelfBook[]> {
  return transact(['books', 'contents'], 'readonly', (transaction, setResult) => {
    const keys = transaction.objectStore('contents').getAllKeys()
    const request = transaction.objectStore('books').getAll()
    request.onsuccess = () => {
      const books = request.result as NovelBook[]
      const saved = new Set(keys.result)
      setResult(books.sort((a, b) => (b.lastReadAt ?? b.importedAt) - (a.lastReadAt ?? a.importedAt))
        .map(book => ({ ...book, contentSaved: saved.has(book.id) })))
    }
  })
}

export function getNovel(id: string): Promise<StoredNovel | undefined> {
  return transact(['books', 'contents'], 'readonly', (transaction, setResult, fail) => {
    const request = transaction.objectStore('books').get(id)
    request.onsuccess = () => {
      const book = request.result as NovelBook | undefined
      if (!book) {
        setResult(undefined)
        return
      }
      const contentRequest = transaction.objectStore('contents').get(id)
      contentRequest.onsuccess = () => {
        const record = contentRequest.result as NovelContentRecord | undefined
        if (!record) {
          if (book.source.kind === 'github') {
            setResult({ book, chapters: [] })
            return
          }
          fail(new Error('书籍正文已丢失，请重新导入此书。'))
          return
        }
        setResult({ book, chapters: record.chapters })
      }
    }
  })
}

export class DuplicateNovelError extends Error {
  constructor(fileName: string) {
    super(`书架中已有「${fileName}」，已跳过。`)
  }
}

export function checkNovelName(fileName: string): Promise<void> {
  return transact(['books'], 'readonly', (transaction, setResult, fail) => {
    const request = transaction.objectStore('books').getKey(fileName)
    request.onsuccess = () => request.result === undefined ? setResult() : fail(new DuplicateNovelError(fileName))
  })
}

export function saveNovel(
  fileName: string,
  source: NovelSource,
  chapters: NovelChapter[],
  coverUrl?: string,
  revision = getNovelCacheRevision(),
): Promise<NovelBook> {
  if (!chapters.length) return Promise.reject(new Error('没有可保存的章节，请检查文件内容。'))
  const book: NovelBook = {
    id: fileName,
    fileName,
    title: fileName.replace(/\.txt$/i, ''),
    source,
    coverUrl,
    importedAt: Date.now(),
    lastReadAt: null,
    progress: 0,
    chapterIndex: 0,
    chapterCount: chapters.length,
    chapterTitle: chapters[0].title,
  }
  return transact(['books', 'contents'], 'readwrite', (transaction, setResult, fail) => {
    if (source.kind === 'github' && revision !== cacheRevision) {
      fail(new Error('小说缓存已清理，本次导入已取消，请重新导入。'))
      return
    }
    // 下载期间其他窗口也可能导入同名书，写入时仍禁止覆盖。
    const request = transaction.objectStore('books').add(book)
    request.onerror = () => {
      if (request.error?.name === 'ConstraintError') fail(new DuplicateNovelError(fileName))
    }
    request.onsuccess = () => {
      transaction.objectStore('contents').put({ id: fileName, chapters } satisfies NovelContentRecord)
      setResult(book)
    }
  })
}

export function restoreNovelContents(book: NovelBook, chapters: NovelChapter[], coverUrl?: string, revision = getNovelCacheRevision()): Promise<StoredNovel> {
  return transact(['books', 'contents'], 'readwrite', (transaction, setResult, fail) => {
    const books = transaction.objectStore('books')
    const request = books.get(book.id)
    request.onsuccess = () => {
      if (revision !== cacheRevision) {
        fail(new Error('小说缓存已清理，本次恢复已取消，请重新下载。'))
        return
      }
      const current = request.result as NovelBook | undefined
      if (!current || current.importedAt !== book.importedAt || current.contentRevision !== book.contentRevision) {
        fail(new Error('这本书已移除或重新导入，请返回书架重新打开。'))
        return
      }
      if (current.chapterIndex < 0 || current.chapterIndex >= chapters.length) {
        fail(new Error(`下载的文件只有 ${chapters.length} 章，无法恢复原第 ${current.chapterIndex + 1} 章。已保留原阅读进度，请确认原文件包含该章节后重试。`))
        return
      }
      const chapter = chapters[current.chapterIndex]!
      const offset = current.offset ?? -1
      const samePosition = current.chapterTitle === chapter.title && offset >= 0 && offset < chapter.content.length
        && current.offsetContext === positionContext(chapter.content, offset)
      const updated: NovelBook = {
        ...current,
        contentRevision: Math.max(Date.now(), (current.contentRevision ?? 0) + 1),
        coverUrl,
        chapterCount: chapters.length,
        chapterTitle: chapter.title,
        offset: samePosition ? offset : -1,
        offsetContext: samePosition ? current.offsetContext : undefined,
        listening: samePosition && current.listening,
      }
      updated.progress = getReadingProgress(chapters, updated)
      books.put(updated)
      transaction.objectStore('contents').put({ id: book.id, chapters } satisfies NovelContentRecord)
      setResult({ book: updated, chapters })
    }
  })
}

export async function clearNovelContents(): Promise<void> {
  // 使清理前已开始的导入与恢复失效，避免下载完成后把缓存写回。
  cacheRevision += 1
  await transact<void>(['books', 'contents'], 'readwrite', (transaction, setResult) => {
    const contents = transaction.objectStore('contents')
    const request = transaction.objectStore('books').openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      const book = cursor.value as NovelBook
      if (book.source.kind === 'github') {
        contents.delete(book.id)
        const updated = { ...book, contentRevision: Math.max(Date.now(), (book.contentRevision ?? 0) + 1) }
        delete updated.coverUrl
        cursor.update(updated)
      }
      cursor.continue()
    }
    setResult(undefined)
  })
  window.dispatchEvent(new Event(NOVEL_CONTENTS_CLEARED_EVENT))
}

function positionContext(content: string, offset: number) {
  return content.slice(Math.max(0, offset - 12), offset + 12)
}

function notifyFinished(book: NovelBook) {
  window.dispatchEvent(new CustomEvent(NOVEL_FINISHED_EVENT, { detail: book }))
  return book
}

// 读完标记独立提交，不能让紧接着的回翻取消它，也不能覆盖暂停的续听位置。
export function markNovelFinished(book: NovelBook): Promise<NovelBook> {
  return transact<NovelBook>(['books'], 'readwrite', (transaction, setResult, fail) => {
    const books = transaction.objectStore('books')
    const request = books.get(book.id)
    request.onsuccess = () => {
      const current = request.result as NovelBook | undefined
      if (!current || current.importedAt !== book.importedAt || current.contentRevision !== book.contentRevision) {
        fail(new Error('这本书已移除或更新，请重新打开。'))
        return
      }
      current.finished = true
      books.put(current)
      setResult(current)
    }
  }).then(notifyFinished)
}

// 阅读器与播放器共用一条写入通道，后到的位置优先，包括还在等待打开数据库的写入。
const progressWrites = new Map<string, AbortController>()

export function updateNovelProgress(id: string, chapterIndex: number, chapterTitle: string, options?: {
  importedAt: number
  contentRevision?: number
  signal?: AbortSignal
  offset?: number
  progress?: number
  listening?: boolean
  content?: string
}): Promise<NovelBook> {
  const controller = new AbortController()
  const { signal } = controller
  const abort = () => controller.abort()
  if (options?.signal?.aborted) return Promise.reject(options.signal.reason)
  options?.signal?.addEventListener('abort', abort, { once: true })
  progressWrites.get(id)?.abort()
  progressWrites.set(id, controller)
  return transact<NovelBook>(['books'], 'readwrite', (transaction, setResult, fail) => {
    if (signal.aborted) {
      fail(signal.reason)
      return
    }
    const cancel = () => {
      try { fail(signal.reason) } catch (error) {
        if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error
      }
    }
    const cleanup = () => signal.removeEventListener('abort', cancel)
    signal.addEventListener('abort', cancel, { once: true })
    transaction.addEventListener('complete', cleanup, { once: true })
    transaction.addEventListener('abort', cleanup, { once: true })
    const books = transaction.objectStore('books')
    const request = books.get(id)
    request.onsuccess = () => {
      const book = request.result as NovelBook | undefined
      if (!book) {
        fail(new Error('书籍已不存在，请返回书架重新导入。'))
        return
      }
      if (options && (book.importedAt !== options.importedAt || book.contentRevision !== options.contentRevision)) {
        fail(new Error('这本书已更新，请重新打开后继续阅读或听书。'))
        return
      }
      if (!Number.isInteger(chapterIndex) || chapterIndex < 0 || chapterIndex >= book.chapterCount) {
        fail(new Error('章节不存在，请重新打开书籍。'))
        return
      }
      const offset = options?.offset ?? -1
      const updated: NovelBook = {
        ...book,
        chapterIndex,
        chapterTitle,
        offset,
        progress: options?.progress,
        listening: options?.listening,
        offsetContext: book.source.kind === 'github' && offset >= 0 && options?.content
          ? positionContext(options.content, offset) : undefined,
        lastReadAt: Date.now(),
      }
      books.put(updated)
      setResult(updated)
    }
  }).finally(() => {
    options?.signal?.removeEventListener('abort', abort)
    if (progressWrites.get(id) === controller) progressWrites.delete(id)
  })
}

export async function deleteNovel(id: string): Promise<void> {
  await transact<void>(['books', 'contents', 'bookmarks', 'activity'], 'readwrite', (transaction, setResult) => {
    transaction.objectStore('books').delete(id)
    transaction.objectStore('contents').delete(id)
    transaction.objectStore('bookmarks').delete(id)
    transaction.objectStore('activity').delete(id)
    setResult(undefined)
  })
  try { localStorage.removeItem(paginationKey(id)) } catch { /* 分页缓存失效不影响书架。 */ }
}
