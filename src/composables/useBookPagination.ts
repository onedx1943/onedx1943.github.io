import { nextTick, onBeforeUnmount, shallowRef, type Ref } from 'vue'
import { paginationKey } from '../services/readerLayout'
import type { NovelBook } from '../types/novel'

export function columnCount(columns: HTMLElement) {
  return Math.max(1, Math.round(columns.scrollWidth / columns.getBoundingClientRect().width))
}

// 每次只挂载少量额外章节。前台翻页直接测量，后台分页不接管当前页和续读位置。
export function useBookPagination(probes: Ref<HTMLElement | undefined>, busy: () => boolean) {
  const batch = shallowRef<number[]>([])
  const starts = shallowRef<number[]>([])
  let signature = ''
  let counts: number[] = []
  let next = 0
  let generation = 0
  let cancel: (() => void) | undefined
  let cacheKey = ''

  function reset() {
    generation++
    cancel?.()
    batch.value = []
    starts.value = []
    next = 0
  }
  onBeforeUnmount(reset)

  function complete() {
    const prefix = [0]
    for (const n of counts) prefix.push(prefix[prefix.length - 1] + n)
    starts.value = prefix
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ signature, counts }))
    } catch { /* 空间不足时仍可使用本次计算结果。 */ }
  }

  function schedule() {
    while (next < counts.length && counts[next]) next++
    if (next >= counts.length) { complete(); return }
    if (typeof requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(measureBatch, { timeout: 180 })
      cancel = () => window.cancelIdleCallback(id)
    } else {
      const id = window.setTimeout(measureBatch, 16)
      cancel = () => window.clearTimeout(id)
    }
  }

  async function measureBatch() {
    if (busy()) {
      const id = window.setTimeout(schedule, 100)
      cancel = () => window.clearTimeout(id)
      return
    }
    const token = generation
    const indices = []
    while (next < counts.length && indices.length < 4) {
      if (!counts[next]) indices.push(next)
      next++
    }
    batch.value = indices
    await nextTick()
    if (token !== generation || !probes.value) return
    for (const node of probes.value.querySelectorAll<HTMLElement>('[data-count]')) {
      if (!node.clientWidth || !node.clientHeight) {
        signature = ''
        batch.value = []
        return
      }
      counts[Number(node.dataset.count)] = columnCount(node)
    }
    batch.value = []
    schedule()
  }

  function update(book: NovelBook, length: number, invalidate = false) {
    const column = probes.value?.querySelector<HTMLElement>('[data-chapter]')
    if (!column?.clientWidth || !column.clientHeight) return
    const { width, height } = column.getBoundingClientRect()
    const style = getComputedStyle(column)
    const key = JSON.stringify([book.id, book.importedAt, book.contentRevision, length, width, height,
      window.innerWidth, window.innerHeight, style.fontFamily, style.fontSize, style.lineHeight,
      style.letterSpacing, style.getPropertyValue('--reader-spacing')])
    if (signature === key && !invalidate) return
    reset()
    signature = key
    cacheKey = paginationKey(book.id)
    counts = Array(length).fill(0)
    if (!invalidate) {
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null')
        if (cached?.signature === key && Array.isArray(cached.counts) && cached.counts.length === length &&
            cached.counts.every((n: number) => Number.isSafeInteger(n) && n > 0)) counts = cached.counts
      } catch { /* 缓存损坏或不可用时重新分页。 */ }
    }
    for (const node of probes.value!.querySelectorAll<HTMLElement>('[data-chapter]')) {
      counts[Number(node.dataset.chapter)] = columnCount(node)
    }
    schedule()
  }

  function label(index: number, page: number) {
    const prefix = starts.value
    return prefix.length ? `${prefix[index] + page + 1}/${prefix[prefix.length - 1]}` : '分页中…'
  }

  return { batch, update, label }
}
