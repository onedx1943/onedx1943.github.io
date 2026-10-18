import { readonly, ref } from 'vue'
import { DEFAULT_READING_SETTINGS, isReadingSettings, loadReadingSettings, saveReadingSettings } from '../services/readingSettings'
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
  if (isReadingSettings(value)) settings.value = value
  const result = saveReadingSettings(value)
  error.value = result.ok ? '' : result.error
  return result
}

function reset() { return update({ ...DEFAULT_READING_SETTINGS }) }

const readingSettings = { settings: readonly(settings), error: readonly(error), initialize, update, reset }
export function useReadingSettings() { return readingSettings }
