import { nextTick, onUnmounted, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { usePlayerPanel } from './usePlayerPanel'
import { useNowPlaying } from './useNowPlaying'

const mainPages = new Set(['novels', 'music', 'settings'])
// 只移动稳定的内容块，避免变换吸顶栏的祖先或接管虚拟列表的行定位。
const panelItems = [
  '.shelf-stats > button', '.shelf-heading > *', '.novel-card',
  '.music-page-heading > *', '.recent-music .music-row', '.playlist-card',
  '.music-overview-heading > *', '.playlist-actions > *', '.playlist-summary', '.music-search',
  '.settings-heading > *', '.settings-navigation', '.settings-group.is-current',
  '.now-playing-album', '.now-playing-lyrics',
].join(',')

export function useShellMotion(main: Ref<HTMLElement | null>) {
  const route = useRoute()
  const { activePanel } = usePlayerPanel()
  const { visible } = useNowPlaying()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let fade: Animation | undefined
  const moves = new Set<Animation>()
  function stopMoves() {
    for (const move of moves) move.cancel()
    moves.clear()
  }
  function stop() {
    fade?.cancel()
    stopMoves()
  }
  reduced.addEventListener('change', stop)
  onUnmounted(() => {
    reduced.removeEventListener('change', stop)
    stop()
  })

  watch(() => route.name, (to, from) => {
    stop()
    if (!main.value || reduced.matches || route.hash || !mainPages.has(String(from)) || !mainPages.has(String(to))) return
    const duration = Number(getComputedStyle(main.value).getPropertyValue('--motion-content-ms'))
    fade = main.value.animate({ opacity: [.4, 1] }, { duration, easing: 'ease-out' })
  }, { flush: 'post' })

  watch(() => !!activePanel.value, async () => {
    if (reduced.matches || window.innerWidth < 1100) return
    const host = visible.value ? document.getElementById('music-now-playing') : main.value
    if (!host || host.closest('.is-reading')) return
    const page = route.fullPath
    const before = new Map<HTMLElement, DOMRect>()
    for (const item of host.querySelectorAll<HTMLElement>(panelItems)) {
      const box = item.getBoundingClientRect()
      if (box.height && box.bottom > 0 && box.top < window.innerHeight) before.set(item, box)
    }
    // 先记录进行中的位置，再取消旧动画。工作区宽度只在 Vue 更新时改变一次。
    stopMoves()
    await nextTick()
    if (reduced.matches || page !== route.fullPath || !host.isConnected || !host.offsetWidth) return
    const style = getComputedStyle(host)
    const duration = Number(style.getPropertyValue('--motion-panel-ms'))
    const easing = style.getPropertyValue('--motion-panel-easing').trim()
    const positions = Array.from(before, ([item, old]) => ({ item, old, box: item.getBoundingClientRect() }))
    for (const { item, old, box } of positions) {
      if (!box.height || box.bottom <= 0 || box.top >= window.innerHeight) continue
      const x = old.left - box.left
      const y = old.top - box.top
      if (!x && !y) continue
      const move = item.animate({ translate: [`${x}px ${y}px`, '0px 0px'] }, { duration, easing })
      moves.add(move)
      move.onfinish = () => moves.delete(move)
    }
  })
}
