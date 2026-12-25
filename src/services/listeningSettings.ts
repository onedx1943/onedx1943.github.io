export interface ListeningSettings {
  voiceURI: string
  rate: number
  pitch: number
}

export const LISTENING_SETTINGS_STORAGE_KEY = 'onedx:v1:listening-settings'
export const SPEECH_RATE = { min: 0.5, max: 3, step: 0.1 } as const
export const trainedVoiceURI = 'tinyvoca:芽衣'
export const tinyVoices = [
  { value: 'tinyvoca:female', label: '普通话女声' },
  { value: 'tinyvoca:male', label: '普通话男声' },
  { value: trainedVoiceURI, label: '芽衣' },
]
export function isTinyVoice(uri: string) { return tinyVoices.some(v => v.value === uri) }

export function listeningVoiceLabel(uri: string, voices: readonly SpeechSynthesisVoice[]): string {
  if (!uri) return '自动选择中文人声'
  return tinyVoices.find(voice => voice.value === uri)?.label
    ?? voices.find(voice => voice.voiceURI === uri)?.name
    ?? '已保存的人声（当前不可用）'
}

export const DEFAULT_LISTENING_SETTINGS: ListeningSettings = {
  voiceURI: '',
  rate: 1,
  pitch: 1,
}

type LoadResult = { ok: true; value: ListeningSettings } | { ok: false; error: string }
type SaveResult = { ok: true } | { ok: false; error: string }

function validStep(value: number, step = 0.1) {
  const units = value / step
  return Math.abs(units - Math.round(units)) < 1e-8
}

export function isListeningSettings(value: unknown): value is ListeningSettings {
  if (typeof value !== 'object' || value === null) return false
  const settings = value as Partial<ListeningSettings>
  return typeof settings.voiceURI === 'string'
    && typeof settings.rate === 'number'
    && Number.isFinite(settings.rate)
    && settings.rate >= SPEECH_RATE.min
    && settings.rate <= SPEECH_RATE.max
    && validStep(settings.rate, SPEECH_RATE.step)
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
    const value: Partial<ListeningSettings> | null = JSON.parse(stored)
    // 旧系统语音允许 0.1–10 倍，仅在读取时限制语速，保留人声和音高。
    if (typeof value?.voiceURI === 'string' && !isTinyVoice(value.voiceURI)
      && typeof value.rate === 'number' && value.rate >= 0.1 && value.rate <= 10 && validStep(value.rate)) {
      value.rate = Math.min(SPEECH_RATE.max, Math.max(SPEECH_RATE.min, value.rate))
    }
    if (isListeningSettings(value)) {
      return { ok: true, value: { voiceURI: value.voiceURI, rate: value.rate, pitch: value.pitch } }
    }
  } catch {
    // 无效的历史设置保留原值，由用户重新保存后替换。
  }
  return { ok: false, error: '已保存的听书设置无效，请重新选择并保存设置。' }
}

export function saveListeningSettings(value: ListeningSettings): SaveResult {
  if (!isListeningSettings(value)) {
    return { ok: false, error: `语速范围为 ${SPEECH_RATE.min}–${SPEECH_RATE.max}，音高范围为 0–2，均以 0.1 为步长。` }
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
