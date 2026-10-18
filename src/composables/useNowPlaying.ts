import { nextTick, readonly, ref } from 'vue'
import { usePlayerPanel } from './usePlayerPanel'

const expanded = ref(false)
const visible = ref(false)
let trigger: HTMLElement | null = null
let scrollTop = 0
let restoreOnClose = true

function close(restorePosition = true) {
  restoreOnClose = restorePosition
  expanded.value = false
  if (!restorePosition) visible.value = false
}

function finishClose() {
  if (expanded.value || !visible.value) return
  // 等收起动画结束后再显示原页面，避免退出过程中滚动位置跳动。
  visible.value = false
  if (!restoreOnClose) return
  void nextTick(() => {
    if (visible.value || !restoreOnClose) return
    window.scrollTo({ top: scrollTop, behavior: 'instant' })
    if (usePlayerPanel().activePanel.value) return
    const destination = trigger?.isConnected ? trigger : document.querySelector<HTMLElement>('#main-content')
    destination?.focus({ preventScroll: true })
  })
}

function toggle() {
  if (expanded.value) { close(); return }
  const opening = !visible.value
  if (opening) {
    trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    scrollTop = window.scrollY
  }
  usePlayerPanel().closePanel()
  visible.value = true
  expanded.value = true
  void nextTick(() => {
    if (!expanded.value) return
    if (opening) window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector<HTMLElement>('#music-now-playing')?.focus({ preventScroll: true })
  })
}

export function useNowPlaying() {
  return { expanded: readonly(expanded), visible: readonly(visible), toggle, close, finishClose }
}
