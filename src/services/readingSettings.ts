import { isReadingFont, SYSTEM_FONT } from './readingFonts'

export interface ReadingSettings {
  font_size: string
  font_family: string
  bg_color: string
  color: string
  day_bg: string
  mode: 'paged' | 'scroll'
  animation: keyof typeof READING_ANIMATIONS
  line_height: number
  paragraph_spacing: number
  letter_spacing: number
  page_margin: number
}

const WARM_BACKGROUND = '#cebfaa'
const LEAF_BACKGROUND = '#b7c8bb'

export const READING_SETTINGS_STORAGE_KEY = 'onedx:v1:reading-settings'
export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  font_size: '18px',
  font_family: SYSTEM_FONT.value,
  bg_color: WARM_BACKGROUND,
  color: '#26221c',
  day_bg: WARM_BACKGROUND,
  mode: 'paged',
  animation: 'cover',
  line_height: 1.8,
  paragraph_spacing: 0.65,
  letter_spacing: 0.02,
  page_margin: 22,
}
export const READING_ANIMATIONS = { curl: '仿真', cover: '覆盖', slide: '平移', none: '无动画' }

export const READING_FONT_SIZE_OPTIONS = [16, 17, 18, 19, 20, 22, 24, 27, 30, 33, 36, 40]
// 旧字号仍可随其他偏好保存，用户主动调节字号时才切换到新档位。
const legacyFontSizes = [6.7, 7.3, 8.7, 10, 12, 14, 18.7, 21.3, 29.3, 32, 34.7, 48, 56]
const validFontSizes = new Set([...READING_FONT_SIZE_OPTIONS, ...legacyFontSizes].map(size => `${size}px`))
export const READING_THEMES = [
  { value: 'legacy-light', label: '纯白', bg_color: '#ffffff', color: '#262626' },
  { value: 'light', label: '暖白', bg_color: WARM_BACKGROUND, color: '#26221c' },
  { value: 'leaf', label: '浅绿', bg_color: LEAF_BACKGROUND, color: '#252f26' },
  { value: 'dark', label: '夜间', bg_color: '#181a1b', color: '#c8c9cc' },
]
export const READING_SPACING = [
  { key: 'line_height', label: '行距', values: [1.55, 1.8, 2.05] },
  { key: 'paragraph_spacing', label: '段距', values: [0.25, 0.65, 1] },
  { key: 'letter_spacing', label: '字距', values: [0, 0.02, 0.08] },
  { key: 'page_margin', label: '边距', values: [14, 22, 30] },
] as const

type LoadResult = { ok: true; value: ReadingSettings } | { ok: false; error: string }
type SaveResult = { ok: true } | { ok: false; error: string }

function isReadingAnimation(value: unknown): value is ReadingSettings['animation'] {
  return typeof value === 'string' && Object.hasOwn(READING_ANIMATIONS, value)
}

function hasValidTypography(value: unknown): value is Pick<ReadingSettings, 'font_size' | 'font_family'> {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<ReadingSettings>
  return isReadingFont(settings.font_family)
    && typeof settings.font_size === 'string' && validFontSizes.has(settings.font_size)
}

export function isReadingSettings(value: unknown): value is ReadingSettings {
  if (!hasValidTypography(value)) return false
  const settings = value as Partial<ReadingSettings>
  return READING_THEMES.some(theme => theme.bg_color === settings.bg_color && theme.color === settings.color)
    && READING_THEMES.some(theme => theme.bg_color === settings.day_bg && theme.value !== 'dark')
    && (settings.mode === 'paged' || settings.mode === 'scroll')
    && isReadingAnimation(settings.animation)
    && READING_SPACING.every(({ key, values }) => values.some(item => item === settings[key]))
}

function findSavedTheme(background: string | undefined) {
  // 旧版按色值保存主题，日间配色和夜间切回的配色都需要兼容。
  if (background === '#fbf8f0') background = WARM_BACKGROUND
  if (background === '#e6efdf') background = LEAF_BACKGROUND
  return READING_THEMES.find(theme => theme.bg_color === background)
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
    if (value && typeof value === 'object' && 'font_family' in value) {
      // 原来的四个本机选项合并到系统字体，保留已有的思源宋体偏好。
      if (value.font_family === 'Noto Serif SC') value.font_family = 'source-han-serif'
      else if (typeof value.font_family === 'string' && ['SimSun', 'Microsoft YaHei', 'KaiTi', 'STXingkai'].includes(value.font_family)) {
        value.font_family = SYSTEM_FONT.value
      }
    }
    if (hasValidTypography(value)) {
      // 旧记录只有字体、字号和配色，保留有效偏好并补齐新增项。
      const saved = value as Partial<ReadingSettings>
      const settings = { ...DEFAULT_READING_SETTINGS, font_size: value.font_size, font_family: value.font_family }
      const theme = findSavedTheme(saved.bg_color)
      if (theme && theme.color === saved.color) {
        settings.bg_color = theme.bg_color
        settings.color = theme.color
        const day = theme.value === 'dark' ? findSavedTheme(saved.day_bg) : theme
        if (day && day.value !== 'dark') settings.day_bg = day.bg_color
      }
      if (saved.mode === 'scroll') settings.mode = saved.mode
      if (isReadingAnimation(saved.animation)) settings.animation = saved.animation
      for (const { key, values } of READING_SPACING) {
        const selected = values.find(item => item === saved[key])
        if (selected !== undefined) settings[key] = selected
      }
      return { ok: true, value: settings }
    }
  } catch {
    // 无效的历史设置保留原值，调整设置后再替换。
  }
  return { ok: false, error: '已保存的阅读设置无效，已使用默认样式。请重新调整设置。' }
}

export function saveReadingSettings(value: ReadingSettings): SaveResult {
  if (!isReadingSettings(value)) return { ok: false, error: '阅读设置无效，请重新调整设置。' }
  try {
    localStorage.setItem(READING_SETTINGS_STORAGE_KEY, JSON.stringify(value))
    return { ok: true }
  } catch {
    return { ok: false, error: '阅读设置保存失败，当前预览仍然生效。请检查浏览器存储权限后重新调整。' }
  }
}
