import { onUnmounted, ref } from 'vue'

export const shellState = ref<'preparing' | 'ready' | 'failed' | 'unsupported'>('preparing')
let attempt = 0

async function activateUpdate(registration: ServiceWorkerRegistration, signal: AbortSignal) {
  // 已下载的版本可直接启用，不依赖本次联网检查。
  if (!registration.waiting && !registration.installing) await registration.update()
  const worker = registration.installing ?? registration.waiting
  if (!worker || signal.aborted) return

  await new Promise<void>(resolve => {
    const activate = () => {
      if (worker.state === 'installed') worker.postMessage({ type: 'activate-shell' })
      if (worker.state === 'redundant') resolve()
    }
    signal.addEventListener('abort', () => resolve(), { once: true })
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true, signal })
    worker.addEventListener('statechange', activate, { signal })
    activate()
  })
}

export async function prepareOffline(retry = false) {
  if (!('serviceWorker' in navigator)) {
    shellState.value = 'unsupported'
    return
  }
  const current = ++attempt
  shellState.value = 'preparing'
  const service = navigator.serviceWorker
  const controller = service.controller
  const listeners = new AbortController()
  const { signal } = listeners
  let port: MessagePort | undefined
  function finish(ready = false) {
    window.clearTimeout(timeout)
    port?.close()
    listeners.abort()
    if (current !== attempt) return
    shellState.value = ready ? 'ready' : 'failed'
  }
  function check() {
    if (!service.controller) return
    listeners.abort()
    const channel = new MessageChannel()
    port = channel.port1
    port.onmessage = ({ data }) => finish(data.ready)
    service.controller.postMessage({ type: 'check-shell', retry }, [channel.port2])
  }
  const timeout = window.setTimeout(() => finish(), 60000)
  try {
    const registration = await service.register('/sw.js', { updateViaCache: 'none' })
    if (signal.aborted || current !== attempt) return
    // 设置页按钮和浏览器刷新都是 reload，普通启动仍让新版在后台等待。
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (controller && !retry && navigation?.type === 'reload') {
      await activateUpdate(registration, signal)
      if (signal.aborted || current !== attempt) return
      if (service.controller !== controller) { window.location.reload(); return }
    }
    if (service.controller) { check(); return }
    service.addEventListener('controllerchange', check, { signal })
    const worker = registration.installing ?? registration.waiting ?? registration.active
    if (!worker || worker.state === 'redundant') { finish(); return }
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !service.controller) finish()
    }, { signal })
  } catch {
    if (service.controller) check()
    else finish()
  }
}

// 浏览器的联网状态只作提示，允许用户直接重试。
export function useOffline() {
  const offline = ref(!navigator.onLine)
  function update() { offline.value = !navigator.onLine }

  window.addEventListener('online', update)
  window.addEventListener('offline', update)
  onUnmounted(() => {
    window.removeEventListener('online', update)
    window.removeEventListener('offline', update)
  })
  return offline
}
