<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { firstOffset, textRect, type TextSpan } from '../../services/readerLayout'
import { columnCount, useBookPagination } from '../../composables/useBookPagination'
import { usePageCurl } from '../../composables/usePageCurl'
import type { NovelBook, NovelChapter } from '../../types/novel'
import type { ReadingSettings } from '../../services/readingSettings'
import ReaderText from './ReaderText.vue'

const props = defineProps<{
  chapters: NovelChapter[]
  book: NovelBook
  offset: number
  tracking: boolean
  settings: ReadingSettings
  family: string
  highlight?: TextSpan | null
  menuOpen: boolean
}>()
const emit = defineEmits<{
  move: [index: number, offset: number]
  menu: []
  closeMenu: []
  notice: [message: string]
}>()

interface Page extends TextSpan { index: number; number: number; count: number }
const viewport = ref<HTMLElement>()
const probes = ref<HTMLElement>()
const current = shallowRef<Page>()
const adjacent = shallowRef<Page>()
const distance = ref(0)
const direction = ref(1)
const settling = ref(false)
const curl = usePageCurl()
const { batch, update, label } = useBookPagination(probes, () => !!drag || settling.value)
const pageLabel = computed(() => current.value && label(current.value.index, current.value.number))
const sheets = computed(() => {
  if (!current.value) return []
  if (!adjacent.value || animation.value === 'none') return [current.value]
  const pages = [current.value, adjacent.value]
  if (animation.value === 'curl') {
    const turning = direction.value > 0 ? current.value : adjacent.value
    for (let i = 0; i < curl.bandCount; i++) pages.push(turning)
  }
  return pages
})
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduceMotion = ref(reduced.matches)
function syncMotion() {
  if (settling.value) finish()
  else if (drag?.moved) { drag = null; reset() }
  reduceMotion.value = reduced.matches
}
const animation = computed(() => reduceMotion.value ? 'none' : props.settings.animation)
// 减少动态效果只关闭绘制，保留仿真模式的手势判定。
const curlMode = computed(() => props.settings.animation === 'curl')
const measuring = computed(() => {
  const index = props.book.chapterIndex
  const pages = [index]
  if (current.value?.number === 0 && index > 0) pages.push(index - 1)
  if (current.value && current.value.number === current.value.count - 1 && index + 1 < props.chapters.length) pages.push(index + 1)
  return pages
})

// 使用与正文完全相同的字体、宽高和段距分栏。仅查当前页和邻页的原文范围。
function measure(index: number, number?: number): Page | undefined {
  const columns = probes.value?.querySelector<HTMLElement>(`[data-chapter="${index}"]`)
  if (!columns?.clientWidth || !columns.clientHeight) return
  const width = columns.getBoundingClientRect().width
  const left = columns.getBoundingClientRect().left
  const count = columnCount(columns)
  const position = number ?? (props.offset < 0 ? 0 : Math.floor((textRect(columns, props.offset).left - left + .5) / width))
  const page = Math.min(count - 1, Math.max(position, 0))
  const boundary = (n: number) => firstOffset(columns, rect => rect.left >= left + n * width - .5)
  const start = page === 0 ? -1 : boundary(page)
  const end = page === count - 1 ? props.chapters[index].content.length : boundary(page + 1)
  return { index, number: page, count, start, end }
}

function layout(fontChanged = false) {
  drag = null
  reset()
  const page = measure(props.book.chapterIndex)
  if (page) {
    current.value = page
    update(props.book, props.chapters.length, fontChanged)
  }
}

let timer: number | undefined
let commit = false
let automatic = false
function reset() {
  window.clearTimeout(timer)
  curl.reset()
  commit = false
  automatic = false
  settling.value = false
  adjacent.value = undefined
  distance.value = 0
}
function containsPosition(page: Page) {
  return page.index === props.book.chapterIndex && props.offset >= page.start && props.offset < page.end
}
function finish() {
  const next = commit && adjacent.value
  const manual = !automatic
  reset()
  if (next) {
    current.value = next
    // 朗读进度由播放器维护，只有手动翻页才会退出跟随。
    if (manual) emit('move', next.index, next.start)
  } else if (current.value && !containsPosition(current.value)) layout()
}
function neighbor(step: number) {
  const page = current.value
  if (!page) return
  const number = page.number + step
  if (number < 0) return measure(page.index - 1, Infinity)
  if (number === page.count) return measure(page.index + 1, 0)
  return measure(page.index, number)
}
function prepare(step: number, y: number, x?: number, target?: Page) {
  direction.value = step
  automatic = !!target
  adjacent.value = target ?? neighbor(step)
  if (adjacent.value && animation.value === 'curl' && viewport.value) curl.start(viewport.value, step, y, x)
}
function settle(advance: boolean) {
  if (!adjacent.value) {
    if (advance) emit('notice', direction.value > 0 ? '已到全书末尾' : '已是全书开头')
    reset()
    return
  }
  commit = advance
  if (advance && !automatic && props.menuOpen) emit('closeMenu')
  if (animation.value === 'none') { finish(); return }
  settling.value = true
  if (animation.value === 'curl') { curl.settle(advance, finish); return }
  distance.value = advance ? -direction.value * 100 : 0
  timer = window.setTimeout(finish, 225)
}
async function turn(step: number, y = window.innerHeight * .72, target?: Page) {
  if (settling.value) { finish(); await nextTick() }
  prepare(step, y, undefined, target)
  if (adjacent.value && (animation.value === 'cover' || animation.value === 'slide')) {
    const next = adjacent.value
    await nextTick()
    if (next !== adjacent.value) return
    viewport.value?.getBoundingClientRect()
  }
  settle(true)
}
function sheetStyle(index: number) {
  if (curl.styles.value) return curl.styles.value.sheets[index]
  const incoming = index === 1
  const forward = direction.value === 1
  const below = incoming === forward
  const fixed = animation.value === 'cover' && below
  const shift = fixed ? 0 : distance.value + (incoming ? direction.value * 100 : 0)
  return { transform: `translate3d(${shift}%,0,0)`, zIndex: below ? 0 : 1 }
}

// iPhone 主屏幕应用可能在手指移入正文前开始历史导航。按起点拦截，保留翻页的 Pointer 事件。
function nearEdge(x: number) {
  const view = window.visualViewport
  const left = view?.offsetLeft ?? 0
  const right = left + (view?.width ?? window.innerWidth)
  return Math.min(x - left, right - x) <= 44
}

let edgeTouch: number | undefined
function guardEdgeSwipe(event: TouchEvent) {
  if (event.touches.length !== 1 || !window.getSelection()?.isCollapsed) {
    edgeTouch = undefined
    return
  }
  const touch = event.touches[0]
  if (event.type === 'touchstart') {
    edgeTouch = undefined
    if (!(event.target instanceof Node) || !viewport.value?.contains(event.target)) return
    if (!nearEdge(touch.clientX)) return
    edgeTouch = touch.identifier
    // 正文延迟到首次移动再拦截，保留行首和行尾的长按选字。
    if (event.target instanceof Element && event.target.closest('p[data-offset]')) return
  }
  if (edgeTouch === touch.identifier && event.cancelable) event.preventDefault()
}

let drag: { id: number; x: number; y: number; time: number; moved: boolean; allowTap: boolean } | null = null
let tap: { x: number; y: number } | undefined
function press(event: PointerEvent) {
  tap = undefined
  const edges = getComputedStyle(viewport.value!)
  const insideX = event.clientX >= parseFloat(edges.paddingLeft) && event.clientX <= window.innerWidth - parseFloat(edges.paddingRight)
  const insideY = event.clientY >= parseFloat(edges.paddingTop) && event.clientY <= window.innerHeight - parseFloat(edges.paddingBottom)
  const allowTap = props.menuOpen || (insideX && insideY)
  const allowDrag = curlMode.value || (insideY && (insideX || event.pointerType === 'touch'))
  if (!event.isPrimary || !window.getSelection()?.isCollapsed || event.button !== 0 || !allowDrag) {
    cancel()
    return
  }
  // 在 pointerdown 替换书页会让 WebKit 取消本次触摸，等确定点按或滑动后再收尾。
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, moved: false, allowTap }
}
async function swipe(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !viewport.value) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (!drag.moved) {
    if (curlMode.value) {
      // 首次横移锁定邻页，后续折返和纵向移动只改变卷曲形状。
      if (Math.abs(dy) >= 9) drag.allowTap = false
      if (!dx) return
    } else {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return
      if (Math.abs(dx) < Math.abs(dy) * 1.25 || event.timeStamp - drag.time > 400) { cancel(); return }
    }
    if (!window.getSelection()?.isCollapsed) { cancel(); return }
    drag.moved = true
    viewport.value.setPointerCapture(event.pointerId)
    if (settling.value) {
      finish()
      await nextTick()
      if (drag?.id !== event.pointerId || !viewport.value) return
    }
    prepare(dx < 0 ? 1 : -1, drag.y, drag.x)
  }
  if (!adjacent.value) return
  if (animation.value === 'curl') curl.drag(event.clientX, event.clientY)
  else if (animation.value !== 'none') {
    distance.value = -direction.value * Math.min(100, Math.max(0, -direction.value * dx / viewport.value.clientWidth * 100))
  }
}
function release(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !viewport.value) return
  const { x, time, moved, allowTap } = drag
  drag = null
  const dx = event.clientX - x
  const elapsed = event.timeStamp - time
  if (moved) {
    const travel = -direction.value * dx
    const quickSwipe = travel > 32 && elapsed < 280
    if (curlMode.value) {
      const middle = viewport.value.clientWidth / 2
      if (adjacent.value && animation.value === 'curl') curl.drag(event.clientX, event.clientY)
      settle(quickSwipe || (direction.value > 0 ? event.clientX < middle : event.clientX > middle))
    } else {
      settle(quickSwipe || travel > viewport.value.clientWidth * .22)
    }
  } else if (allowTap && elapsed < 400 && Math.abs(dx) < 10 && window.getSelection()?.isCollapsed) {
    tap = { x: x / window.innerWidth, y: event.clientY }
    // 边缘 touchstart 被取消后不会合成 click，侧边轻点在抬手时完成。
    if (event.pointerType === 'touch' && nearEdge(x)) click()
  }
}
// 触屏的 click 晚于 pointerup，等 click 再打开弹窗，避免同一次轻点落在遮罩上。
function click() {
  if (tap === undefined) return
  if (props.menuOpen) emit('closeMenu')
  else if (tap.x >= 1 / 3 && tap.x < 2 / 3) {
    if (settling.value) finish()
    emit('menu')
  } else void turn(tap.x < 1 / 3 ? -1 : 1, tap.y)
  tap = undefined
}
function cancel() {
  if (drag?.moved) settle(false)
  drag = null
}

const resize = new ResizeObserver(() => layout())
function onFontsLoaded() { layout(true) }
onMounted(() => {
  window.addEventListener('touchstart', guardEdgeSwipe, { capture: true, passive: false })
  window.addEventListener('touchmove', guardEdgeSwipe, { capture: true, passive: false })
  reduced.addEventListener('change', syncMotion)
  resize.observe(probes.value!)
  document.fonts.addEventListener('loadingdone', onFontsLoaded)
  layout()
})
onBeforeUnmount(() => {
  window.removeEventListener('touchstart', guardEdgeSwipe, true)
  window.removeEventListener('touchmove', guardEdgeSwipe, true)
  reduced.removeEventListener('change', syncMotion)
  resize.disconnect()
  document.fonts.removeEventListener('loadingdone', onFontsLoaded)
  reset()
})
watch([() => props.family, () => props.settings.font_size,
  () => props.settings.line_height, () => props.settings.paragraph_spacing, () => props.settings.letter_spacing,
  () => props.settings.page_margin], () => layout(), { flush: 'post' })
watch([() => props.book.chapterIndex, () => props.offset, () => props.tracking], ([index, , tracking], [, , wasTracking]) => {
  if (automatic && adjacent.value) {
    // 朗读光标可能在动画结束前多次推进，同一目标页只翻一次。
    if (tracking && containsPosition(adjacent.value)) return
    finish()
  }
  const page = current.value
  if (!page) { layout(); return }
  if (drag?.moved || settling.value || containsPosition(page)) return
  if (!tracking || !wasTracking || animation.value === 'none') { layout(); return }
  const target = measure(index)
  if (!target) { layout(); return }
  const delta = target.index - page.index || target.number - page.number
  if (delta) void turn(Math.sign(delta), undefined, target)
}, { flush: 'post' })
defineExpose({ turn, current, pageLabel })
</script>

<template>
  <div ref="viewport" class="reader-pages" :class="{ settling, dragging: adjacent && !settling, curling: !!curl.styles.value, 'menu-open': menuOpen }"
    @click="click" @pointerdown="press" @pointermove="swipe" @pointerup="release" @pointercancel="cancel" @contextmenu="cancel">
    <div ref="probes" class="reader-measure" aria-hidden="true" inert>
      <ReaderText v-for="i in measuring" :key="i" :chapter="chapters[i]" :data-chapter="i" />
      <ReaderText v-for="i in batch" :key="'count' + i" :chapter="chapters[i]" :data-count="i" />
    </div>
    <div v-if="curl.styles.value" class="curl-shadow" :style="curl.styles.value.shadow" aria-hidden="true"></div>
    <div v-for="(page, i) in sheets" :key="i" class="sheet" :class="{ 'sheet-under': i === (direction > 0 ? 1 : 0), 'sheet-back': i >= 2 }"
      :style="sheetStyle(i)" :aria-hidden="i > 0" :inert="i > 0">
      <div class="sheet-heading">{{ chapters[page.index].title }}</div>
      <ReaderText :chapter="chapters[page.index]" :start="page.start" :end="page.end" :highlight="i < 2 && page.index === book.chapterIndex ? highlight : null" />
      <div class="sheet-number" aria-label="全书页码">{{ label(page.index, page.number) }}</div>
    </div>
  </div>
</template>

<style scoped src="./ReaderPages.css"></style>
