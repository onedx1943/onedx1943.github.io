import { onUnmounted, ref } from 'vue'

export const shellState = ref<'preparing' | 'ready' | 'failed' | 'unsupported'>('preparing')
export const shellRevision = ref('')
let attempt = 0

export async function prepareOffline(retry = false) {
  if (!('serviceWorker' in navigator)) {
    shellState.value = 'unsupported'
    return
  }
  const current = ++attempt
  shellState.value = 'preparing'
  const service = navigator.serviceWorker
  let port: MessagePort | undefined
  function finish(ready = false, revision = '') {
    window.clearTimeout(timeout)
    port?.close()
    service.removeEventListener('controllerchange', check)
    if (current !== attempt) return
    shellRevision.value = revision
    shellState.value = ready ? 'ready' : 'failed'
  }
  function check() {
    if (!service.controller) return
    service.removeEventListener('controllerchange', check)
    const channel = new MessageChannel()
    port = channel.port1
    port.onmessage = ({ data }) => finish(data.ready, data.revision)
    service.controller.postMessage({ type: 'check-shell', retry }, [channel.port2])
  }
  const timeout = window.setTimeout(() => finish(), 60000)
  try {
    const registration = await service.register('/sw.js', { updateViaCache: 'none' })
    if (current !== attempt) return
    if (service.controller) { check(); return }
    service.addEventListener('controllerchange', check)
    const worker = registration.installing ?? registration.waiting ?? registration.active
    if (!worker || worker.state === 'redundant') { finish(); return }
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && !service.controller) finish()
    })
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
