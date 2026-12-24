import type { ReadingFont } from './readingFonts'

interface StoredFont {
  value: string
  label: string
  blob: Blob
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('onedx-fonts-v1', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('custom', { keyPath: 'value' })
      request.result.createObjectStore('downloads', { keyPath: 'value' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transact<T>(
  name: 'custom' | 'downloads',
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  let database: IDBDatabase | undefined
  try {
    database = await openDatabase()
    const transaction = database.transaction(name, mode)
    const request = action(transaction.objectStore(name))
    return await new Promise<T>((resolve, reject) => {
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'QuotaExceededError') {
      throw new Error('字体存储空间不足，请清理后重试。')
    }
    throw new Error('无法访问本机字体，请检查浏览器的存储权限。')
  } finally {
    database?.close()
  }
}

export function listCustomFonts(): Promise<StoredFont[]> {
  return transact('custom', 'readonly', store => store.getAll())
}

export function readFont(font: ReadingFont): Promise<StoredFont | undefined> {
  return transact(font.url ? 'downloads' : 'custom', 'readonly', store => store.get(font.value))
}

export function saveFont({ value, label, url }: ReadingFont, blob: Blob) {
  return transact(url ? 'downloads' : 'custom', 'readwrite', store => store.put({ value, label, blob }))
}

export function removeCustomFont(value: string) {
  return transact('custom', 'readwrite', store => store.delete(value))
}

export function clearFontDownloads() {
  return transact('downloads', 'readwrite', store => store.clear())
}
