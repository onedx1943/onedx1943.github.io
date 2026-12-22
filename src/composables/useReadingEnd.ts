import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

function lastLineVisible(root: HTMLElement) {
  const last = root.querySelector<HTMLElement>('p[data-end]:last-child') ?? root.querySelector('h2')
  if (!last?.clientWidth) return false
  const rect = last.getBoundingClientRect()
  const top = rect.bottom - parseFloat(getComputedStyle(last).lineHeight)
  const viewport = window.visualViewport
  const style = getComputedStyle(root)
  const upper = Math.max(viewport?.offsetTop ?? 0, parseFloat(style.getPropertyValue('--safe-top')) || 0)
  const lower = Math.min((viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight),
    window.innerHeight - (parseFloat(style.getPropertyValue('--safe-bottom')) || 0))
  if (top < upper || rect.bottom > lower) return false
  // 检查整行的实际占位，排除悬浮播放器、工具栏和安全区遮挡。
  const obstacles = document.querySelectorAll('.mobile-running-head, .mobile-running-foot, .reader-heading, .reader-toolbar, .reader-feedback, .speech-player, .music-player, .novel-listening-panel')
  for (const obstacle of obstacles) {
    const box = obstacle.getBoundingClientRect()
    if (box.height && box.left < rect.right && box.right > rect.left && box.top < rect.bottom && box.bottom > top) return false
  }
  return true
}

export function useReadingEnd(
  prose: Ref<HTMLElement | null>,
  lastChapter: () => boolean,
  lastPage: () => boolean,
  covered: () => boolean,
  audioOwnsEnd: () => boolean,
  finish: () => void,
) {
  let frame = 0
  let atEnd = false
  function check() {
    frame = 0
    if (!lastChapter()) { atEnd = false; return }
    if (document.hidden || covered()) return
    const visible = prose.value ? lastLineVisible(prose.value) : lastPage()
    // 暂停、报错或中断本身不能把播放中看过的末页变成已读完。
    if (visible && !atEnd && !audioOwnsEnd()) finish()
    atEnd = visible
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(check)
  }
  const resize = new ResizeObserver(schedule)
  watch(prose, (root, previous) => {
    if (previous) resize.unobserve(previous)
    if (root) resize.observe(root)
  }, { flush: 'post', immediate: true })
  watch([lastChapter, lastPage, covered, prose], schedule, { flush: 'post' })
  onMounted(() => {
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    document.addEventListener('visibilitychange', schedule)
  })
  onBeforeUnmount(() => {
    resize.disconnect()
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    window.visualViewport?.removeEventListener('resize', schedule)
    document.removeEventListener('visibilitychange', schedule)
  })
  return schedule
}
