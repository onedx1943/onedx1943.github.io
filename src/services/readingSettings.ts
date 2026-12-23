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
  font_size: '18.7px',
  font_family: 'Noto Serif SC',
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
export const READING_FONT_OPTIONS = [
  { value: 'Noto Serif SC', label: '思源宋体', family: 'var(--font-reading)' },
  { value: 'SimSun', label: '宋体', family: 'SimSun, "Songti SC", STSong, var(--font-reading)' },
  { value: 'Microsoft YaHei', label: '雅黑', family: '"Microsoft YaHei", "PingFang SC", var(--font-body)' },
  { value: 'KaiTi', label: '楷体', family: 'KaiTi, "Kaiti SC", STKaiti, var(--font-reading)' },
  { value: 'STXingkai', label: '行楷', family: 'STXingkai, "Xingkai SC", "Kaiti SC", KaiTi, var(--font-reading)' },
]

export function getReadingFont(font: string) {
  return READING_FONT_OPTIONS.find(option => option.value === font)?.family ?? 'var(--font-reading)'
}

export const READING_FONT_SIZE_OPTIONS = [
  { value: '56px', label: '初号 · 56 px' },
  { value: '48px', label: '小初 · 48 px' },
  { value: '34.7px', label: '一号 · 34.7 px' },
  { value: '32px', label: '小一 · 32 px' },
  { value: '29.3px', label: '二号 · 29.3 px' },
  { value: '24px', label: '小二 · 24 px' },
  { value: '22px', label: '22 px' },
  { value: '21.3px', label: '三号 · 21.3 px' },
  { value: '20px', label: '小三 · 20 px' },
  { value: '18.7px', label: '四号 · 18.7 px' },
  { value: '18px', label: '18 px' },
  { value: '17px', label: '17 px' },
  { value: '16px', label: '小四 · 16 px' },
  { value: '14px', label: '五号 · 14 px' },
  { value: '12px', label: '小五 · 12 px' },
  { value: '10px', label: '六号 · 10 px' },
  { value: '8.7px', label: '小六 · 8.7 px' },
  { value: '7.3px', label: '七号 · 7.3 px' },
  { value: '6.7px', label: '八号 · 6.7 px' },
]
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
  return READING_FONT_OPTIONS.some(option => option.value === settings.font_family)
    && READING_FONT_SIZE_OPTIONS.some(option => option.value === settings.font_size)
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
  if (!isReadingSettings(value)) return { ok: false, error: '阅读设置无效，请重新调整或恢复默认。' }
  try {
    localStorage.setItem(READING_SETTINGS_STORAGE_KEY, JSON.stringify(value))
    return { ok: true }
  } catch {
    return { ok: false, error: '阅读设置保存失败，当前预览仍然生效。请检查浏览器存储权限后重新调整或恢复默认。' }
  }
}
