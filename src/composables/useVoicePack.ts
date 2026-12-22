import { computed, ref } from 'vue'

export const voiceRoot = '/voices/tinyvoca-v1/'
export const voiceCache = 'onedx-tinyvoca-v1'
const files = [
  ['ort/ort.wasm.min.js', '5mVock+ISOV8wqVuS+o6W4bOP/gbLaEerI7XqwKye9Q='],
  ['ort/ort-wasm-simd-threaded.mjs', 'dF63wM5vGKaqUhlxsod7q8f/sn7stYqzvG5e9Gkmcug='],
  ['frontend/normalize.js', 'XrEwgd5WjVLBQztWgPc9O5nWPs6U39k6gqUvKBHzOiY='],
  ['frontend/g2p.js', '34oI9QeYlg+4o220koaRB3U6Nw13ALMbJVmSLXG+oFA='],
  ['ort/ort-wasm-simd-threaded.wasm', 'IH0CvkWRwVawqY8CTz1YAFtbBMkidNdZ+zkDOMY1Weo='],
  ['model_fp16.onnx', 'CffKiJj+WnkR4GW2KM/FVOJUKSEMim1leY6QK30GgiA='],
] as const

const supported = typeof Audio !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Worker !== 'undefined' &&
  typeof WebAssembly !== 'undefined' && typeof BigInt64Array !== 'undefined' && 'caches' in window
const state = ref<'empty' | 'checking' | 'loading' | 'ready' | 'removing'>('empty')
const count = ref(0)
const error = ref('')
let job: AbortController | undefined
const problem = computed(() => {
  if (!supported) return '此浏览器环境不支持内置语音，请切换系统语音。'
  if (state.value === 'checking') return '正在检查内置语音包…'
  if (state.value === 'loading') return '正在下载内置语音包…'
  return state.value === 'ready' ? '' : '请在听书设置下载内置语音包，或切换系统语音。'
})

async function prepare(download = false) {
  if (!supported || job || state.value === 'removing') return
  const task = job = new AbortController()
  if (download) state.value = 'loading'
  else if (state.value !== 'ready') state.value = 'checking'
  error.value = ''
  try {
    const cache = await caches.open(voiceCache)
    const paths = new Set((await cache.keys()).map(request => new URL(request.url).pathname))
    if (task.signal.aborted) return
    // 逐个校验并缓存，重试复用先前成功的文件，避免同时缓存两个大文件。
    const missing = files.filter(([file]) => !paths.has(voiceRoot + file))
    count.value = files.length - missing.length
    if (download) {
      for (const [file, hash] of missing) {
        const url = voiceRoot + file
        const response = await fetch(url, { cache: 'no-store', signal: task.signal, integrity: 'sha256-' + hash })
        if (!response.ok) throw new Error()
        await cache.put(url, response)
        if (task.signal.aborted) return
        count.value++
      }
    }
    state.value = count.value === files.length ? 'ready' : 'empty'
  } catch (cause) {
    if (task.signal.aborted) return
    state.value = 'empty'
    error.value = cause instanceof DOMException && cause.name === 'QuotaExceededError' ? '存储空间不足，请清理后重试。'
      : download ? '下载未完成，请检查网络和存储空间后重试。' : '无法读取语音包，请检查浏览器存储权限。'
  } finally {
    if (job === task) job = undefined
  }
}

async function remove() {
  if (!('caches' in window)) return
  job?.abort()
  job = undefined
  state.value = 'removing'
  error.value = ''
  try {
    await caches.delete(voiceCache)
    count.value = 0
  } catch {
    error.value = '语音包未能清除，请重试。'
  } finally {
    state.value = 'empty'
  }
}

const pack = { state, count, total: files.length, supported, problem, error, prepare, remove }
export function useVoicePack() { return pack }
