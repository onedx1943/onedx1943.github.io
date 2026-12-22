export interface ListeningSettings {
  voiceURI: string
  rate: number
  pitch: number
}

export const LISTENING_SETTINGS_STORAGE_KEY = 'onedx:v1:listening-settings'
export const tinyVoices = [
  { value: 'tinyvoca:female', label: '普通话女声' },
  { value: 'tinyvoca:male', label: '普通话男声' },
]
export function isTinyVoice(uri: string) { return tinyVoices.some(v => v.value === uri) }

export const DEFAULT_LISTENING_SETTINGS: ListeningSettings = {
  voiceURI: '',
  rate: 1,
  pitch: 1,
}

type LoadResult = { ok: true; value: ListeningSettings } | { ok: false; error: string }
type SaveResult = { ok: true } | { ok: false; error: string }

function validStep(value: number) {
  return Math.abs(value * 10 - Math.round(value * 10)) < 1e-8
}

export function isListeningSettings(value: unknown): value is ListeningSettings {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<ListeningSettings>
  return typeof settings.voiceURI === 'string'
    && typeof settings.rate === 'number'
    && Number.isFinite(settings.rate)
    && (isTinyVoice(settings.voiceURI) ? settings.rate >= 0.7 && settings.rate <= 1.5 : settings.rate >= 0.1 && settings.rate <= 10)
    && validStep(settings.rate)
    && typeof settings.pitch === 'number'
    && Number.isFinite(settings.pitch)
    && settings.pitch >= 0
    && settings.pitch <= 2
    && validStep(settings.pitch)
}

export function loadListeningSettings(): LoadResult {
  let stored: string | null
  try {
    stored = localStorage.getItem(LISTENING_SETTINGS_STORAGE_KEY)
  } catch {
    return { ok: false, error: '无法读取听书设置，请检查浏览器的存储权限后重试。' }
  }
  if (stored === null) return { ok: true, value: { ...DEFAULT_LISTENING_SETTINGS } }

  try {
    const value: unknown = JSON.parse(stored)
    if (isListeningSettings(value)) {
      return { ok: true, value: { voiceURI: value.voiceURI, rate: value.rate, pitch: value.pitch } }
    }
  } catch {
    // 无效的历史设置保留原值，由用户重新保存后替换。
  }
  return { ok: false, error: '已保存的听书设置无效，请重新选择并保存设置。' }
}

export function saveListeningSettings(value: ListeningSettings): SaveResult {
  const rateRange = isTinyVoice(value.voiceURI) ? '0.7–1.5' : '0.1–10'
  if (!isListeningSettings(value)) {
    return { ok: false, error: `语速范围为 ${rateRange}，音高范围为 0–2，均以 0.1 为步长。` }
  }

  try {
    localStorage.setItem(LISTENING_SETTINGS_STORAGE_KEY, JSON.stringify({
      voiceURI: value.voiceURI,
      rate: value.rate,
      pitch: value.pitch,
    }))
    return { ok: true }
  } catch {
    return { ok: false, error: '听书设置保存失败，浏览器存储可能不可用。请检查存储权限后重试。' }
  }
}
