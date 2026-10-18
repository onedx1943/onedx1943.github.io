import type { MusicTrack } from '../types/music'

export interface MusicHistoryEntry {
  track: MusicTrack
  position: number
  lastPlayedAt: number
}

export const MUSIC_HISTORY_STORAGE_KEY = 'onedx:v1:music-history'

type LoadResult = { ok: true; value: MusicHistoryEntry[] } | { ok: false; error: string }
type SaveResult = { ok: true } | { ok: false; error: string }

function isTrack(value: unknown): value is MusicTrack {
  if (typeof value !== 'object' || value === null) return false
  const track = value as Partial<MusicTrack>
  return [track.id, track.fileName, track.title, track.apiUrl, track.audioUrl]
    .every(field => typeof field === 'string' && field.trim().length > 0)
    && typeof track.size === 'number' && Number.isFinite(track.size) && track.size >= 0
    && (track.artist === undefined || typeof track.artist === 'string')
    && (track.album === undefined || typeof track.album === 'string')
}

function isHistory(value: unknown): value is MusicHistoryEntry[] {
  if (!Array.isArray(value) || value.length > 3) return false
  const ids = new Set<string>()
  return value.every((item: unknown) => {
    if (typeof item !== 'object' || item === null) return false
    const entry = item as Partial<MusicHistoryEntry>
    if (!isTrack(entry.track)
      || typeof entry.position !== 'number' || !Number.isFinite(entry.position) || entry.position < 0
      || typeof entry.lastPlayedAt !== 'number' || !Number.isFinite(entry.lastPlayedAt) || entry.lastPlayedAt < 0
      || ids.has(entry.track.id)) return false
    ids.add(entry.track.id)
    return true
  })
}

function historyRecord(entry: MusicHistoryEntry): MusicHistoryEntry {
  const track = entry.track
  return {
    track: {
      id: track.id, fileName: track.fileName, title: track.title,
      apiUrl: track.apiUrl, audioUrl: track.audioUrl, size: track.size,
      artist: track.artist, album: track.album,
    },
    position: entry.position,
    lastPlayedAt: entry.lastPlayedAt,
  }
}

export function loadMusicHistory(): LoadResult {
  let stored: string | null
  try {
    stored = localStorage.getItem(MUSIC_HISTORY_STORAGE_KEY)
  } catch {
    return { ok: false, error: '无法读取播放记录，请检查浏览器的存储权限后重试。' }
  }
  if (stored === null) return { ok: true, value: [] }
  try {
    const value: unknown = JSON.parse(stored)
    if (isHistory(value)) return { ok: true, value: value.map(historyRecord) }
  } catch {
    // 无效记录保留原值，在后续成功播放并保存时替换。
  }
  return { ok: false, error: '已保存的播放记录无效，播放歌曲后将重新保存。' }
}

export function saveMusicHistory(entries: readonly MusicHistoryEntry[]): SaveResult {
  if (!isHistory(entries)) return { ok: false, error: '播放记录无效，无法保存。' }
  try {
    localStorage.setItem(MUSIC_HISTORY_STORAGE_KEY, JSON.stringify(entries.map(historyRecord)))
    return { ok: true }
  } catch {
    return { ok: false, error: '播放记录保存失败，浏览器存储可能不可用。请检查存储权限后重试。' }
  }
}
