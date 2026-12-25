import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { firstOffset, textRect } from '../services/readerLayout'

export function useReaderScroll(
  prose: Ref<HTMLElement | null>,
  index: () => number,
  offset: Ref<number>,
  tracking: Ref<boolean>,
  save: (index: number, offset: number) => void,
) {
  let pending = false
  let timer: number | undefined
  let pendingSince = 0
  let targetY = 0
  let reported: number | undefined

  function inset() {
    const header = document.querySelector('.mobile-running-head, .reader-tools:not([inert]) .reader-heading')
    const safe = prose.value && parseFloat(getComputedStyle(prose.value).getPropertyValue('--safe-top'))
    return Math.max(header?.getBoundingClientRect().bottom ?? 0, safe || 0) + 8
  }
  function record() {
    const root = prose.value
    if (!pending || !root) return
    pending = false
    const top = inset()
    const title = root.querySelector('h2')
    const start = title && title.getBoundingClientRect().bottom > top ? -1 : firstOffset(root, rect => rect.bottom > top)
    if (offset.value !== start) {
      reported = start
      save(index(), start)
    }
  }
  function onScroll() {
    if (!prose.value || Math.abs(window.scrollY - targetY) < 1) return
    targetY = window.scrollY
    const now = performance.now()
    if (!pending) pendingSince = now
    pending = true
    window.clearTimeout(timer)
    // 长时间连续滚动也定期保存，避免系统直接结束后台进程时丢掉整段进度。
    if (now - pendingSince >= 750) record()
    else timer = window.setTimeout(record, 125)
  }
  function align(follow = false) {
    const root = prose.value
    if (!root || !root.clientWidth || (follow && pending)) return
    pending = false
    const rect = textRect(root, offset.value)
    const top = inset()
    const dock = parseFloat(getComputedStyle(root).getPropertyValue('--player-dock-height')) || 0
    if (follow && rect.top >= top && rect.bottom < window.innerHeight - dock - 70) return
    const y = offset.value < 0 ? 0 : window.scrollY + rect.top - top - (follow ? window.innerHeight * .22 : 4)
    window.scrollTo({ top: y, behavior: 'instant' })
    targetY = window.scrollY
  }
  const resize = new ResizeObserver(() => align())
  watch(prose, (root, old) => {
    if (old) {
      pending = false
      resize.unobserve(old)
    }
    if (root) resize.observe(root)
  }, { flush: 'post' })
  watch([index, offset, tracking], ([chapter, start, playing], [previous, previousStart, wasPlaying]) => {
    // 从当前位置恢复跟随时，保留首行在屏幕上的位置。
    const local = chapter === previous && (reported === start || (playing && start === previousStart))
    reported = undefined
    if (!local) align(playing && wasPlaying && previous === chapter)
  }, { flush: 'post' })
  function onVisibilityChange() {
    if (document.hidden) record()
  }
  onMounted(() => {
    if (prose.value) resize.observe(prose.value)
    align()
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', record)
  })
  onBeforeUnmount(() => {
    record()
    resize.disconnect()
    window.clearTimeout(timer)
    window.removeEventListener('scroll', onScroll)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', record)
  })
  return { record, align, get manual() { return pending } }
}
