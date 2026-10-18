import type { NovelBook, NovelChapter, NovelSource, StoredNovel } from '../types/novel'

const DATABASE_NAME = 'onedx-novels-v1'
export const NOVEL_CONTENTS_CLEARED_EVENT = 'onedx:novel-contents-cleared'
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
      const request = indexedDB.open(DATABASE_NAME, 1)
      request.onupgradeneeded = () => {
        const database = request.result
        database.createObjectStore('books', { keyPath: 'id' })
        database.createObjectStore('contents', { keyPath: 'id' })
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

async function transact<T>(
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

export function listNovels(): Promise<NovelBook[]> {
  return transact(['books'], 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore('books').getAll()
    request.onsuccess = () => {
      const books = request.result as NovelBook[]
      setResult(books.sort((a, b) => (b.lastReadAt ?? b.importedAt) - (a.lastReadAt ?? a.importedAt)))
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
    chapterIndex: 0,
    chapterCount: chapters.length,
    chapterTitle: chapters[0].title,
  }
  return transact(['books', 'contents'], 'readwrite', (transaction, setResult, fail) => {
    if (source.kind === 'github' && revision !== cacheRevision) {
      fail(new Error('小说缓存已清理，本次导入已取消，请重新导入。'))
      return
    }
    // 摘要与正文一起提交，同名覆盖失败时仍保留原书及其进度。
    transaction.objectStore('books').put(book)
    transaction.objectStore('contents').put({ id: fileName, chapters } satisfies NovelContentRecord)
    setResult(book)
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
      if (!current || current.importedAt !== book.importedAt) {
        fail(new Error('这本书已移除或重新导入，请返回书架重新打开。'))
        return
      }
      if (current.chapterIndex < 0 || current.chapterIndex >= chapters.length) {
        fail(new Error(`下载的文件只有 ${chapters.length} 章，无法恢复原第 ${current.chapterIndex + 1} 章。已保留原阅读进度，请确认原文件包含该章节后重试。`))
        return
      }
      const updated: NovelBook = {
        ...current,
        coverUrl,
        chapterCount: chapters.length,
        chapterTitle: chapters[current.chapterIndex]!.title,
      }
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
        const updated = { ...book }
        delete updated.coverUrl
        cursor.update(updated)
      }
      cursor.continue()
    }
    setResult(undefined)
  })
  window.dispatchEvent(new Event(NOVEL_CONTENTS_CLEARED_EVENT))
}

export function updateNovelProgress(id: string, chapterIndex: number, chapterTitle: string, options?: { importedAt: number; signal?: AbortSignal }): Promise<NovelBook> {
  return transact(['books'], 'readwrite', (transaction, setResult, fail) => {
    const signal = options?.signal
    if (signal?.aborted) {
      fail(new Error('已取消进度保存。'))
      return
    }
    const cancel = () => {
      // 提交已结束但完成事件尚未送达时，无需再次中止事务。
      try { transaction.abort() } catch (error) {
        if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error
      }
    }
    const cleanup = () => signal?.removeEventListener('abort', cancel)
    signal?.addEventListener('abort', cancel, { once: true })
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
      if (options && book.importedAt !== options.importedAt) {
        fail(new Error('这本书已重新导入，请重新打开后继续阅读或听书。'))
        return
      }
      if (!Number.isInteger(chapterIndex) || chapterIndex < 0 || chapterIndex >= book.chapterCount) {
        fail(new Error('章节不存在，请重新打开书籍。'))
        return
      }
      const updated: NovelBook = {
        ...book,
        chapterIndex,
        chapterTitle,
        lastReadAt: Date.now(),
      }
      books.put(updated)
      setResult(updated)
    }
  })
}

export function deleteNovel(id: string): Promise<void> {
  return transact(['books', 'contents'], 'readwrite', (transaction, setResult) => {
    transaction.objectStore('books').delete(id)
    transaction.objectStore('contents').delete(id)
    setResult(undefined)
  })
}
