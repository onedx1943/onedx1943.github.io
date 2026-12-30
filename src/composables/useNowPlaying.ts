import { nextTick, readonly, ref } from 'vue'
import { usePlayerPanel } from './usePlayerPanel'

const expanded = ref(false)
const visible = ref(false)
let trigger: HTMLElement | null = null
let scrollTop = 0
let restoreOnClose = true
let albumTransition: ViewTransition | undefined

function stopAlbumTransition() {
  if (!albumTransition) return
  albumTransition.skipTransition()
  albumTransition = undefined
  document.documentElement.classList.remove('switching-album')
}

function albumCover(full: boolean) {
  const selector = full ? '.now-playing-cover:not([inert] *)' : '.music-player-art'
  const image = document.querySelector<HTMLImageElement>(selector)
  return image?.offsetWidth ? image : null
}

function changeView(opening: boolean, update: (shared: boolean) => void) {
  const root = document.documentElement
  const source = albumCover(!opening)
  if (albumTransition || !source || !document.startViewTransition || usePlayerPanel().activePanel.value
    || root.matches('.opening-book, .closing-book') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    stopAlbumTransition()
    update(false)
    return
  }
  root.classList.add('switching-album')
  const transition = document.startViewTransition(async () => {
    // 切页或连点可能早于快照完成，已取消的回调不能再改变播放器状态。
    if (albumTransition !== transition) return
    update(true)
    await nextTick()
    if (albumCover(opening)?.src !== source.src) transition.skipTransition()
  })
  albumTransition = transition
  const cleanup = () => {
    if (albumTransition !== transition) return
    albumTransition = undefined
    root.classList.remove('switching-album')
  }
  void transition.ready.catch(() => {})
  void transition.finished.then(cleanup, cleanup)
}

function close(restorePosition = true) {
  restoreOnClose = restorePosition
  if (!restorePosition) {
    stopAlbumTransition()
    expanded.value = visible.value = false
    return
  }
  if (!expanded.value) {
    stopAlbumTransition()
    return
  }
  changeView(false, shared => {
    expanded.value = false
    if (shared) finishClose()
  })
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
  changeView(true, () => {
    usePlayerPanel().closePanel()
    visible.value = true
    expanded.value = true
    void nextTick(() => {
      if (!expanded.value) return
      if (opening) window.scrollTo({ top: 0, behavior: 'instant' })
      document.querySelector<HTMLElement>('#music-now-playing')?.focus({ preventScroll: true })
    })
  })
}

export function useNowPlaying() {
  return { expanded: readonly(expanded), visible: readonly(visible), toggle, close, finishClose }
}
