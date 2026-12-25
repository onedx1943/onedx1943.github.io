import { shallowReadonly, shallowRef } from 'vue'
import { downloadMusicAudio } from '../services/musicAudio'
import { getMusicAudio, getMusicCacheRevision, saveMusicAudio } from '../services/musicStorage'
import { readMusicMetadata } from '../services/musicMetadata'
import { useMusicLibrary } from './useMusicLibrary'
import type { MusicTrack } from '../types/music'

const downloading = shallowRef<Record<string, number | null | 'saving'>>({})
const errors = shallowRef<Record<string, string>>({})
const requests = new Map<string, { controller: AbortController; promise: Promise<void> }>()

function download(track: MusicTrack): Promise<void> {
  const existing = requests.get(track.id)
  if (existing) return existing.promise
  const controller = new AbortController()
  const revision = getMusicCacheRevision()
  downloading.value = { ...downloading.value, [track.id]: null }
  errors.value = { ...errors.value, [track.id]: '' }
  const promise = (async () => {
    try {
      const cached = await getMusicAudio(track.id)
      const blob = cached ?? await downloadMusicAudio(track, controller.signal, (fraction) => {
        if (!controller.signal.aborted) downloading.value = { ...downloading.value, [track.id]: fraction }
      })
      controller.signal.throwIfAborted()
      downloading.value = { ...downloading.value, [track.id]: 'saving' }
      const enriched = { ...track, ...await readMusicMetadata(blob) }
      controller.signal.throwIfAborted()
      const saved = await saveMusicAudio(enriched, blob, revision)
      if (!saved) throw new Error('缓存已清理，本次下载未保存，请重新下载。')
      await useMusicLibrary().refreshCache()
      void useMusicLibrary().updateTrackMetadata(enriched, revision)
    } catch (cause) {
      if (!controller.signal.aborted) errors.value = { ...errors.value, [track.id]: cause instanceof Error ? cause.message : '下载失败，请重试。' }
    } finally {
      requests.delete(track.id)
      const remaining = { ...downloading.value }
      delete remaining[track.id]
      downloading.value = remaining
    }
  })()
  requests.set(track.id, { controller, promise })
  return promise
}

function cancel(id: string) { requests.get(id)?.controller.abort() }
function cancelAll() { for (const { controller } of requests.values()) controller.abort() }
function pending(id: string) { return requests.get(id)?.promise }

const downloads = { downloading: shallowReadonly(downloading), errors: shallowReadonly(errors), download, cancel, cancelAll, pending }
export function useMusicDownloads() { return downloads }
if (import.meta.hot) import.meta.hot.dispose(cancelAll)
