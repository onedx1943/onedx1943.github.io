import { computed, ref, shallowRef, watch } from 'vue'
import { createCustomFont, getReadingFont, OPEN_FONTS } from '../services/readingFonts'
import type { ReadingFont } from '../services/readingFonts'
import { clearFontDownloads, listCustomFonts, readFont, removeCustomFont, saveFont } from '../services/readingFontStorage'
import { DEFAULT_READING_SETTINGS } from '../services/readingSettings'
import { useReadingSettings } from './useReadingSettings'

const { settings, update } = useReadingSettings()
const customFonts = ref<ReadingFont[]>([])
const progress = ref<Record<string, number | undefined>>({})
const error = ref('')
const active = shallowRef<{ font: ReadingFont; face: FontFace }>()
const jobs = new Map<string, { controller: AbortController; promise: Promise<FontFace> }>()
let initialized: Promise<void> | undefined
let clearing: Promise<void> | undefined
let selection = 0

const family = computed(() => {
  const value = settings.value.font_family
  return active.value?.font.value === value ? active.value.font.family : getReadingFont(value)
})

function register(font: ReadingFont, face: FontFace) {
  if (active.value?.font.value === font.value) return
  document.fonts.add(face)
  if (active.value) document.fonts.delete(active.value.face)
  active.value = { font, face }
}

function unregister() {
  if (active.value) document.fonts.delete(active.value.face)
  active.value = undefined
}

// 切换到系统字体或重置时释放大字库，本机副本仍留在 IndexedDB。
watch(() => settings.value.font_family, value => {
  if (active.value && active.value.font.value !== value) unregister()
}, { flush: 'sync' })

function forgetCustom(value: string) {
  if (settings.value.font_family === value) update({ font_family: DEFAULT_READING_SETTINGS.font_family })
  customFonts.value = customFonts.value.filter(item => item.value !== value)
}

async function loadFace(font: ReadingFont, blob: Blob) {
  try {
    return await new FontFace(font.family, await blob.arrayBuffer()).load()
  } catch {
    throw new Error('无法载入字体，请检查字体文件是否完整或格式是否支持。')
  }
}

async function restore() {
  try {
    if (clearing) await clearing
    const value = settings.value.font_family
    const files = await listCustomFonts()
    customFonts.value = files.map(file => createCustomFont(file.value, file.label))
    const font = OPEN_FONTS.find(item => item.value === value) ?? customFonts.value.find(item => item.value === value)
    if (!font) {
      if (value.startsWith('custom:')) forgetCustom(value)
      return
    }
    // 恢复阅读时只读取已保存的当前字体，避免打开书籍就下载字包。
    const file = font.url ? await readFont(font) : files.find(item => item.value === value)
    if (file) {
      const face = await loadFace(font, file.blob)
      if (settings.value.font_family === value) register(font, face)
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '无法恢复本机字体。'
  }
}

function initialize() {
  return initialized ??= restore()
}

async function download(font: ReadingFont, signal: AbortSignal): Promise<Blob> {
  if (!font.url) {
    forgetCustom(font.value)
    throw new Error('找不到本机字体，请重新导入。')
  }
  progress.value[font.value] = 0
  try {
    const response = await fetch(font.url, { signal, cache: 'no-store' })
    if (!response.ok) throw new Error()
    const reader = response.body?.getReader()
    if (!reader) return await response.blob()
    const total = font.bytes ?? Number(response.headers.get('content-length'))
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let received = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.byteLength
      if (total > 0) progress.value[font.value] = Math.min(100, Math.floor(received / total * 100))
    }
    return new Blob(chunks)
  } catch {
    throw new Error('字体下载失败，请检查网络后重新选择。')
  }
}

async function prepare(font: ReadingFont, signal: AbortSignal) {
  if (font.url && clearing) await clearing
  const stored = await readFont(font)
  signal.throwIfAborted()
  if (stored) return loadFace(font, stored.blob)
  const blob = await download(font, signal)
  const face = await loadFace(font, blob)
  signal.throwIfAborted()
  await saveFont(font, blob)
  return face
}

function request(font: ReadingFont) {
  const existing = jobs.get(font.value)
  if (existing) return existing
  const controller = new AbortController()
  const promise = prepare(font, controller.signal).finally(() => {
    jobs.delete(font.value)
    delete progress.value[font.value]
  })
  const job = { controller, promise }
  jobs.set(font.value, job)
  return job
}

function cancelSelection() {
  selection++
  error.value = ''
}

async function select(font: ReadingFont) {
  cancelSelection()
  const current = selection
  if ((font.url || font.value.startsWith('custom:')) && active.value?.font.value !== font.value) {
    const job = request(font)
    try {
      const face = await job.promise
      // 允许之前的下载完成并保存，只有最后一次选择能改变正文。
      if (current !== selection || job.controller.signal.aborted) return
      register(font, face)
    } catch (cause) {
      if (current === selection && !job.controller.signal.aborted) {
        error.value = cause instanceof Error ? cause.message : '字体载入失败，请重试。'
      }
      return
    }
  }
  update({ font_family: font.value })
}

async function importFont(file: File) {
  cancelSelection()
  const current = selection
  const extension = /\.(ttf|otf|woff2?)$/i
  if (!extension.test(file.name)) {
    error.value = '请选择 TTF、OTF、WOFF 或 WOFF2 字体文件。'
    return false
  }
  try {
    await initialize()
    const font = createCustomFont('custom:' + crypto.randomUUID(), file.name.replace(extension, ''))
    const face = await loadFace(font, file)
    await saveFont(font, file)
    customFonts.value.push(font)
    if (current === selection) {
      register(font, face)
      update({ font_family: font.value })
    }
    return true
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '字体导入失败，请重试。'
    return false
  }
}

async function remove(font: ReadingFont) {
  if (!font.value.startsWith('custom:')) return false
  error.value = ''
  try {
    await removeCustomFont(font.value)
    jobs.get(font.value)?.controller.abort()
    forgetCustom(font.value)
    return true
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '字体删除失败，请重试。'
    return false
  }
}

async function releaseDownloads() {
  const pending = []
  for (const font of OPEN_FONTS) {
    const job = jobs.get(font.value)
    if (job) {
      job.controller.abort()
      pending.push(job.promise)
    }
  }
  await Promise.allSettled([initialized, ...pending])
  await clearFontDownloads()
  if (active.value?.font.url) unregister()
}

function clearDownloads() {
  return clearing ??= releaseDownloads().finally(() => { clearing = undefined })
}

const readingFonts = { customFonts, progress, error, family, initialize, select, cancelSelection, importFont, remove, clearDownloads }
export function useReadingFonts() { return readingFonts }
