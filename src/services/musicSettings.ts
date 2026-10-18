import { parseContentsUrl } from './githubContents'

export interface MusicSettings {
  volume: number
  rate: number
  mode: 'list' | 'single' | 'random'
  lyricsApi: string
}

export const MUSIC_SETTINGS_STORAGE_KEY = 'onedx:v1:music-settings'
export const MUSIC_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]
export const DEFAULT_MUSIC_SETTINGS: MusicSettings = {
  volume: 5,
  rate: 1,
  mode: 'list',
  lyricsApi: 'https://api.github.com/repos/onedx1943/Lyrics/contents',
}

type LoadResult = { ok: true; value: MusicSettings } | { ok: false; error: string }
type SaveResult = { ok: true } | { ok: false; error: string }

function isMusicSettings(value: unknown): value is MusicSettings {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<MusicSettings>
  if (typeof settings.volume !== 'number' || !Number.isInteger(settings.volume) || settings.volume < 0 || settings.volume > 100
    || typeof settings.rate !== 'number' || !MUSIC_RATES.includes(settings.rate)
    || !['list', 'single', 'random'].includes(settings.mode ?? '') || typeof settings.lyricsApi !== 'string') return false
  try {
    parseContentsUrl(settings.lyricsApi)
    return true
  } catch {
    return false
  }
}

export function loadMusicSettings(): LoadResult {
  let stored: string | null
  try {
    stored = localStorage.getItem(MUSIC_SETTINGS_STORAGE_KEY)
  } catch {
    return { ok: false, error: '无法读取音乐设置，请检查浏览器的存储权限后重试。' }
  }
  if (stored === null) return { ok: true, value: { ...DEFAULT_MUSIC_SETTINGS } }
  try {
    const value: unknown = JSON.parse(stored)
    if (isMusicSettings(value)) {
      return { ok: true, value: { volume: value.volume, rate: value.rate, mode: value.mode, lyricsApi: value.lyricsApi.trim() } }
    }
  } catch {
    // 无效的历史设置保留原值，由用户重新保存后替换。
  }
  return { ok: false, error: '已保存的音乐设置无效，请重新填写并保存设置。' }
}

export function saveMusicSettings(value: MusicSettings): SaveResult {
  if (!isMusicSettings(value)) {
    return { ok: false, error: '请填写有效的音乐设置：音量为 0–100 的整数，选择可用倍速和播放模式，并填写 GitHub Contents API 目录地址。' }
  }
  try {
    localStorage.setItem(MUSIC_SETTINGS_STORAGE_KEY, JSON.stringify({
      volume: value.volume, rate: value.rate, mode: value.mode, lyricsApi: value.lyricsApi.trim(),
    }))
    return { ok: true }
  } catch {
    return { ok: false, error: '音乐设置保存失败，浏览器存储可能不可用。请检查存储权限后重试。' }
  }
}
