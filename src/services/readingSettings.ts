export interface ReadingSettings {
  font_size: string
  font_family: string
  bg_color: string
  color: string
}

export const READING_SETTINGS_STORAGE_KEY = 'onedx:v1:reading-settings'
export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  font_size: '18.7px',
  font_family: 'Noto Serif SC',
  bg_color: '#fbf8f0',
  color: '#26221c',
}
export const READING_FONT_OPTIONS = [
  { value: 'Noto Serif SC', label: '思源宋体' },
  { value: 'SimSun', label: '宋体' },
  { value: 'Microsoft YaHei', label: '雅黑' },
  { value: 'KaiTi', label: '楷体' },
  { value: 'STXingkai', label: '行楷' },
]
export const READING_FONT_SIZE_OPTIONS = [
  { value: '56px', label: '初号 · 56 px' },
  { value: '48px', label: '小初 · 48 px' },
  { value: '34.7px', label: '一号 · 34.7 px' },
  { value: '32px', label: '小一 · 32 px' },
  { value: '29.3px', label: '二号 · 29.3 px' },
  { value: '24px', label: '小二 · 24 px' },
  { value: '21.3px', label: '三号 · 21.3 px' },
  { value: '20px', label: '小三 · 20 px' },
  { value: '18.7px', label: '四号 · 18.7 px' },
  { value: '16px', label: '小四 · 16 px' },
  { value: '14px', label: '五号 · 14 px' },
  { value: '12px', label: '小五 · 12 px' },
  { value: '10px', label: '六号 · 10 px' },
  { value: '8.7px', label: '小六 · 8.7 px' },
  { value: '7.3px', label: '七号 · 7.3 px' },
  { value: '6.7px', label: '八号 · 6.7 px' },
]
export const READING_THEMES = [
  { value: 'light', label: '浅色', bg_color: '#fbf8f0', color: '#26221c' },
  { value: 'dark', label: '深色', bg_color: '#181a1b', color: '#c8c9cc' },
  { value: 'legacy-light', label: '原有浅色', bg_color: '#ffffff', color: '#262626' },
]

type LoadResult = { ok: true; value: ReadingSettings } | { ok: false; error: string }
type SaveResult = { ok: true } | { ok: false; error: string }

function hasValidTypography(value: unknown): value is Pick<ReadingSettings, 'font_size' | 'font_family'> {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<ReadingSettings>
  return READING_FONT_OPTIONS.some(option => option.value === settings.font_family)
    && READING_FONT_SIZE_OPTIONS.some(option => option.value === settings.font_size)
}

export function isReadingSettings(value: unknown): value is ReadingSettings {
  if (!hasValidTypography(value)) return false
  const settings = value as Partial<ReadingSettings>
  return READING_THEMES.some(theme => theme.bg_color === settings.bg_color && theme.color === settings.color)
}

function copySettings(value: ReadingSettings): ReadingSettings {
  return { font_size: value.font_size, font_family: value.font_family, bg_color: value.bg_color, color: value.color }
}

export function loadReadingSettings(): LoadResult {
  let stored: string | null
  try {
    stored = localStorage.getItem(READING_SETTINGS_STORAGE_KEY)
  } catch {
    return { ok: false, error: '无法读取阅读设置，已使用默认样式。请检查浏览器的存储权限。' }
  }
  if (stored === null) return { ok: true, value: { ...DEFAULT_READING_SETTINGS } }
  try {
    const value: unknown = JSON.parse(stored)
    if (isReadingSettings(value)) return { ok: true, value: copySettings(value) }
    if (hasValidTypography(value)) {
      return { ok: true, value: { ...DEFAULT_READING_SETTINGS, font_size: value.font_size, font_family: value.font_family } }
    }
  } catch {
    // 无效的历史设置保留原值，调整设置后再替换。
  }
  return { ok: false, error: '已保存的阅读设置无效，已使用默认样式。请重新调整设置。' }
}

export function saveReadingSettings(value: ReadingSettings): SaveResult {
  if (!isReadingSettings(value)) return { ok: false, error: '请选择可用的字体、字号和浅色或深色配色。' }
  try {
    localStorage.setItem(READING_SETTINGS_STORAGE_KEY, JSON.stringify(copySettings(value)))
    return { ok: true }
  } catch {
    return { ok: false, error: '阅读设置保存失败，当前预览仍然生效。请检查浏览器存储权限后重新调整或恢复默认。' }
  }
}
