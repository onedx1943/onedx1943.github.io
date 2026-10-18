import type { MusicPlaylist, MusicTrack } from '../types/music'

const DATABASE_NAME = 'onedx-music-v1'

export type MusicCacheType = 'images' | 'lyrics' | 'audio' | 'all'
let cacheRevision = 0
const lastCleared = { audio: 0, images: 0, lyrics: 0 }

export function getMusicCacheRevision(type?: Exclude<MusicCacheType, 'all'>): number {
  return type ? lastCleared[type] : cacheRevision
}

function storageError(error: unknown): Error {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return new Error('浏览器存储空间不足，音乐数据保存失败。请释放空间后重试。')
  }
  return new Error('无法访问音乐存储，请检查浏览器是否允许此网站保存数据后重试。')
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false
    try {
      const request = indexedDB.open(DATABASE_NAME, 1)
      request.onupgradeneeded = () => {
        const database = request.result
        const store = database.createObjectStore('playlists', { keyPath: 'id' })
        database.createObjectStore('audio', { keyPath: 'id' })
        database.createObjectStore('audio-metadata', { keyPath: 'id' })
        database.createObjectStore('lyrics', { keyPath: 'id' })
        // 仅首次创建数据库时初始化，用户删除默认歌单后不再自动补回。
        store.add({
          id: 'favorites', name: '我喜欢的音乐', kind: 'local', apiUrl: '', tracks: [], syncedAt: null,
        } satisfies MusicPlaylist)
        store.add({
          id: 'default-github', name: 'onedx的歌单', kind: 'github',
          apiUrl: 'https://api.github.com/repos/onedx1943/musicLowBitRate/contents', tracks: [], syncedAt: null,
        } satisfies MusicPlaylist)
      }
      request.onblocked = () => {
        settled = true
        reject(new Error('音乐存储正在被其他页面使用，请关闭其他本站页面后重试。'))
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
  action: (transaction: IDBTransaction, setResult: (value: T) => void) => void,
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
      try {
        action(transaction, (value) => { result = value })
      } catch (error) {
        failure = storageError(error)
        transaction.abort()
      }
    } catch (error) {
      database.close()
      reject(storageError(error))
    }
  })
}

export function loadMusicPlaylists(): Promise<MusicPlaylist[]> {
  return transact(['playlists'], 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore('playlists').getAll()
    request.onsuccess = () => setResult(request.result as MusicPlaylist[])
  })
}

export function saveMusicPlaylist(playlist: MusicPlaylist): Promise<void> {
  return transact(['playlists'], 'readwrite', (transaction, setResult) => {
    transaction.objectStore('playlists').put({
      id: playlist.id,
      name: playlist.name,
      kind: playlist.kind,
      apiUrl: playlist.apiUrl,
      syncedAt: playlist.syncedAt,
      tracks: playlist.tracks.map(trackRecord),
    } satisfies MusicPlaylist)
    setResult(undefined)
  })
}

export function deleteMusicPlaylist(id: string): Promise<void> {
  return transact(['playlists'], 'readwrite', (transaction, setResult) => {
    transaction.objectStore('playlists').delete(id)
    setResult(undefined)
  })
}

function trackRecord(track: MusicTrack): MusicTrack {
  return {
    id: track.id, fileName: track.fileName, title: track.title,
    apiUrl: track.apiUrl, audioUrl: track.audioUrl, size: track.size,
    artist: track.artist, album: track.album, artwork: track.artwork, metadataRead: track.metadataRead,
  }
}

export function loadCachedMusic(): Promise<MusicTrack[]> {
  return transact(['audio-metadata'], 'readonly', (transaction, setResult) => {
    // 离线列表只读取摘要，避免将整库音频同时载入内存。
    const request = transaction.objectStore('audio-metadata').getAll()
    request.onsuccess = () => setResult(request.result as MusicTrack[])
  })
}

export function getCachedMusicTrack(id: string): Promise<MusicTrack | null> {
  return transact(['audio-metadata'], 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore('audio-metadata').get(id)
    request.onsuccess = () => setResult(request.result ?? null)
  })
}

export function getMusicAudio(id: string): Promise<Blob | null> {
  return transact(['audio'], 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore('audio').get(id)
    request.onsuccess = () => setResult(request.result?.blob ?? null)
  })
}

export function saveMusicAudio(track: MusicTrack, blob: Blob, expectedRevision = cacheRevision): Promise<boolean> {
  return transact(['audio', 'audio-metadata'], 'readwrite', (transaction, setResult) => {
    if (expectedRevision < lastCleared.audio) { setResult(false); return }
    const record = trackRecord(track)
    if (expectedRevision < lastCleared.images) {
      delete record.artwork
      delete record.metadataRead
    }
    transaction.objectStore('audio').put({ id: record.id, blob })
    transaction.objectStore('audio-metadata').put(record)
    setResult(true)
  })
}

export function deleteMusicAudio(id: string): Promise<void> {
  return transact(['audio', 'audio-metadata'], 'readwrite', (transaction, setResult) => {
    transaction.objectStore('audio').delete(id)
    transaction.objectStore('audio-metadata').delete(id)
    setResult(undefined)
  })
}

export function getMusicLyrics(key: string): Promise<string | null> {
  return transact(['lyrics'], 'readonly', (transaction, setResult) => {
    const request = transaction.objectStore('lyrics').get(key)
    request.onsuccess = () => setResult(request.result?.text ?? null)
  })
}

export function saveMusicLyrics(key: string, text: string, expectedRevision = cacheRevision): Promise<void> {
  return transact(['lyrics'], 'readwrite', (transaction, setResult) => {
    if (expectedRevision < lastCleared.lyrics) { setResult(undefined); return }
    transaction.objectStore('lyrics').put({ id: key, text })
    setResult(undefined)
  })
}

function clearArtwork(transaction: IDBTransaction, includeAudio: boolean) {
  for (const storeName of includeAudio ? ['playlists', 'audio-metadata', 'audio'] : ['playlists']) {
    const request = transaction.objectStore(storeName).openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      const value = cursor.value
      if (storeName === 'playlists') {
        const playlist = value as MusicPlaylist
        if (playlist.tracks.some((track) => track.artwork !== undefined || track.metadataRead !== undefined)) {
          cursor.update({ ...playlist, tracks: playlist.tracks.map((track) => {
            const updated = { ...track }
            delete updated.artwork
            delete updated.metadataRead
            return updated
          }) })
        }
      } else if (storeName === 'audio-metadata' && (value.artwork !== undefined || value.metadataRead !== undefined)) {
        delete value.artwork
        delete value.metadataRead
        cursor.update(value)
      } else if (storeName === 'audio' && value.track) {
        // 旧缓存曾在音频记录中重复保存曲目信息，清除冗余记录中的封面。
        delete value.track
        cursor.update(value)
      }
      cursor.continue()
    }
  }
}

export async function clearMusicCache(type: MusicCacheType): Promise<void> {
  cacheRevision += 1
  for (const category of ['audio', 'images', 'lyrics'] as const) {
    if (type === category || type === 'all') lastCleared[category] = cacheRevision
  }
  const stores = type === 'lyrics' ? ['lyrics']
    : type === 'audio' ? ['audio', 'audio-metadata']
      : type === 'images' ? ['playlists', 'audio-metadata', 'audio']
        : ['playlists', 'audio-metadata', 'audio', 'lyrics']
  await transact<void>(stores, 'readwrite', (transaction, setResult) => {
    if (type === 'images' || type === 'all') clearArtwork(transaction, type !== 'all')
    if (type === 'lyrics' || type === 'all') transaction.objectStore('lyrics').clear()
    if (type === 'audio' || type === 'all') {
      transaction.objectStore('audio').clear()
      transaction.objectStore('audio-metadata').clear()
    }
    setResult(undefined)
  })
  window.dispatchEvent(new CustomEvent('music-cache-cleared', { detail: type }))
}

export function mergeMusicTrackMetadata(track: MusicTrack, expectedRevision = cacheRevision): Promise<boolean> {
  return transact(['playlists', 'audio-metadata'], 'readwrite', (transaction, setResult) => {
    const metadata: Partial<MusicTrack> = {
      title: track.title, artist: track.artist, album: track.album,
      artwork: track.artwork, metadataRead: track.metadataRead,
    }
    if (expectedRevision < lastCleared.images) {
      delete metadata.artwork
      delete metadata.metadataRead
    }
    const request = transaction.objectStore('playlists').openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      const playlist = cursor.value as MusicPlaylist
      if (playlist.tracks.some((item) => item.id === track.id)) {
        cursor.update({ ...playlist, tracks: playlist.tracks.map((item) => item.id === track.id ? { ...item, ...metadata } : item) })
      }
      cursor.continue()
    }
    const cached = transaction.objectStore('audio-metadata').get(track.id)
    cached.onsuccess = () => {
      if (cached.result) transaction.objectStore('audio-metadata').put({ ...cached.result, ...metadata })
    }
    setResult(true)
  })
}
