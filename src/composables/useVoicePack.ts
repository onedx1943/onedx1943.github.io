import { computed, reactive, ref } from 'vue'
import { trainedVoiceURI } from '../services/listeningSettings'

export const voiceRoot = '/voices/tinyvoca-v1/'
export const voiceCache = 'onedx-tinyvoca-v1'
const trainedVersion = '4a786a123f44'
const trainedRoot = `/voices/tinyvoca-${trainedVersion}/`
const trainedCachePrefix = 'onedx-tinyvoca-trained-'
const trainedCache = trainedCachePrefix + trainedVersion
const sharedFiles = [
  ['ort/ort.wasm.min.js', 49026, '5mVock+ISOV8wqVuS+o6W4bOP/gbLaEerI7XqwKye9Q='],
  ['ort/ort-wasm-simd-threaded.mjs', 24618, 'dF63wM5vGKaqUhlxsod7q8f/sn7stYqzvG5e9Gkmcug='],
  ['frontend/normalize.js', 36896, 'XrEwgd5WjVLBQztWgPc9O5nWPs6U39k6gqUvKBHzOiY='],
  ['frontend/g2p.js', 986230, '34oI9QeYlg+4o220koaRB3U6Nw13ALMbJVmSLXG+oFA='],
  ['ort/ort-wasm-simd-threaded.wasm', 11246032, 'IH0CvkWRwVawqY8CTz1YAFtbBMkidNdZ+zkDOMY1Weo='],
] as const
const standardFiles = [['model_fp16.onnx', 14340887, 'CffKiJj+WnkR4GW2KM/FVOJUKSEMim1leY6QK30GgiA=']] as const
const trainedFiles = [
  ['frontend.js', 2477, 'zYOpnbotRi24Ae1j7Ggp9O4f+h1pLBTjJ3TOTtwAwMc='],
  ['model.onnx', 21417172, 'SnhqEj9EbwLYkQYD9dSeA9v2NnXsjgKpVn453jy0iLQ='],
] as const

export const voiceSupported = typeof Audio !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Worker !== 'undefined' &&
  typeof WebAssembly !== 'undefined' && typeof BigInt64Array !== 'undefined' && 'caches' in window
const saved = ref(new Set<string>())
const checking = ref(false)
const loading = ref('')
const removing = ref('')
let job: AbortController | undefined

async function refresh(signal?: AbortSignal) {
  const paths = new Set<string>()
  for (const name of [voiceCache, trainedCache]) {
    if (signal?.aborted || !await caches.has(name)) continue
    const cache = await caches.open(name)
    for (const request of await cache.keys()) paths.add(new URL(request.url).pathname)
  }
  if (!signal?.aborted) saved.value = paths
}

function createPack(trained: boolean) {
  const root = trained ? trainedRoot : voiceRoot
  const cacheName = trained ? trainedCache : voiceCache
  const files = [
    ...sharedFiles.map(([file, bytes, hash]) => ({ url: voiceRoot + file, cache: voiceCache, bytes, hash })),
    ...(trained ? trainedFiles : standardFiles).map(([file, bytes, hash]) => ({ url: root + file, cache: cacheName, bytes, hash })),
  ]
  const missing = computed(() => files.filter(file => !saved.value.has(file.url)))
  const error = ref('')
  const state = computed(() => {
    if (removing.value === root || removing.value === 'all') return 'removing'
    if (loading.value === root) return 'loading'
    if (!missing.value.length) return 'ready'
    return checking.value ? 'checking' : 'empty'
  })
  const problem = computed(() => {
    if (!voiceSupported) return '此浏览器环境不支持内置语音，请切换系统语音。'
    if (state.value === 'checking') return '正在检查内置语音包…'
    if (state.value === 'loading') return '正在下载内置语音包…'
    return state.value === 'ready' ? '' : '请在听书设置下载内置语音包，或切换系统语音。'
  })

  async function prepare(download = false) {
    if (!voiceSupported || job || removing.value) return
    const task = job = new AbortController()
    if (download) loading.value = root
    else checking.value = true
    error.value = ''
    try {
      await refresh(task.signal)
      if (!download || task.signal.aborted) return
      // 两个模型共用前端和推理库，按缺失文件逐个校验，重试时保留已经完成的部分。
      for (const file of missing.value) {
        const cache = await caches.open(file.cache)
        const response = await fetch(file.url, { cache: 'no-store', signal: task.signal, integrity: 'sha256-' + file.hash })
        if (!response.ok) throw new Error()
        await cache.put(file.url, response)
        if (task.signal.aborted) return
        saved.value.add(file.url)
      }
    } catch (cause) {
      if (task.signal.aborted) return
      error.value = cause instanceof DOMException && cause.name === 'QuotaExceededError' ? '存储空间不足，请清理后重试。'
        : download ? '下载未完成，请检查网络和存储空间后重试。' : '无法读取语音包，请检查浏览器存储权限。'
    } finally {
      if (job === task) {
        job = undefined
        checking.value = false
        loading.value = ''
      }
    }
  }

  return reactive({
    trained, root, cacheName, state, problem, error, prepare, total: files.length,
    count: computed(() => files.length - missing.value.length),
    size: computed(() => (missing.value.reduce((sum, file) => sum + file.bytes, 0) / 1e6).toFixed(1)),
    busy: computed(() => !!removing.value || (!!loading.value && loading.value !== root)),
    partial: computed(() => hasOwnFiles(trained) || (!hasOwnFiles(!trained) && missing.value.length < files.length)),
  })
}

function hasOwnFiles(trained: boolean) {
  return trained
    ? trainedFiles.some(([file]) => saved.value.has(trainedRoot + file))
    : saved.value.has(voiceRoot + standardFiles[0][0])
}

const standardPack = createPack(false)
const trainedPack = createPack(true)
export function useVoicePack(uri: string) { return uri === trainedVoiceURI ? trainedPack : standardPack }

export async function removeVoicePack(uri?: string) {
  if (!('caches' in window)) return
  job?.abort()
  job = undefined
  loading.value = ''
  checking.value = false
  const all = uri === undefined
  const trained = uri === trainedVoiceURI
  removing.value = all ? 'all' : useVoicePack(uri).root
  if (all || trained) trainedPack.error = ''
  if (all || !trained) standardPack.error = ''
  try {
    // 其他窗口可能刚下载了另一包，确认其仍需哪些文件后再清理。
    if (!all) await refresh()
    if (all || trained) {
      for (const name of await caches.keys()) {
        if (name.startsWith(trainedCachePrefix)) await caches.delete(name)
      }
    }
    if (all || !hasOwnFiles(!trained)) {
      await caches.delete(voiceCache)
    } else if (!trained) {
      const cache = await caches.open(voiceCache)
      await cache.delete(voiceRoot + standardFiles[0][0])
    }
    await refresh()
  } catch {
    throw new Error('语音包未能清除，请重试。')
  } finally {
    removing.value = ''
  }
}
