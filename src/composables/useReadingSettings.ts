import { readonly, ref } from 'vue'
import { DEFAULT_READING_SETTINGS, READING_THEMES, isReadingSettings, loadReadingSettings, saveReadingSettings } from '../services/readingSettings'
import type { ReadingSettings } from '../services/readingSettings'

const settings = ref<ReadingSettings>({ ...DEFAULT_READING_SETTINGS })
const error = ref('')
let initialized = false

function initialize() {
  if (initialized) return
  initialized = true
  const result = loadReadingSettings()
  if (result.ok) settings.value = result.value
  else error.value = result.error
}

function update(patch: Partial<ReadingSettings>) {
  initialize()
  const value = { ...settings.value, ...patch }
  if (patch.bg_color && patch.bg_color !== '#181a1b') value.day_bg = patch.bg_color
  if (isReadingSettings(value)) settings.value = value
  const result = saveReadingSettings(value)
  error.value = result.ok ? '' : result.error
  return result
}

function reset() { return update({ ...DEFAULT_READING_SETTINGS }) }

function toggleNight() {
  const next = settings.value.bg_color === '#181a1b' ? settings.value.day_bg : '#181a1b'
  const theme = READING_THEMES.find(item => item.bg_color === next)!
  return update({ bg_color: theme.bg_color, color: theme.color })
}

const readingSettings = { settings: readonly(settings), error: readonly(error), initialize, update, reset, toggleNight }
export function useReadingSettings() { return readingSettings }
