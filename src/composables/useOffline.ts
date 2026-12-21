import { onUnmounted, ref } from 'vue'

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
