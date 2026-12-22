<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { firstOffset, textRect, type TextSpan } from '../../services/readerLayout'
import { columnCount, useBookPagination } from '../../composables/useBookPagination'
import type { NovelBook, NovelChapter } from '../../types/novel'
import type { ReadingSettings } from '../../services/readingSettings'
import ReaderText from './ReaderText.vue'

const props = defineProps<{
  chapters: NovelChapter[]
  book: NovelBook
  offset: number
  settings: ReadingSettings
  highlight?: TextSpan | null
}>()
const emit = defineEmits<{
  move: [index: number, offset: number]
  menu: []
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
const { batch, update, label } = useBookPagination(probes, () => !!drag || settling.value)
const pageLabel = computed(() => current.value && label(current.value.index, current.value.number))
const sheets = computed(() => {
  if (!current.value) return []
  return adjacent.value && animation.value !== 'none' ? [current.value, adjacent.value] : [current.value]
})
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduceMotion = ref(reduced.matches)
function syncMotion() { reduceMotion.value = reduced.matches }
const animation = computed(() => reduceMotion.value ? 'none' : props.settings.animation)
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
function reset() {
  window.clearTimeout(timer)
  commit = false
  settling.value = false
  adjacent.value = undefined
  distance.value = 0
}
function finish() {
  const next = commit && adjacent.value
  reset()
  if (next) {
    current.value = next
    emit('move', next.index, next.start)
  } else if (current.value && (props.offset < current.value.start || props.offset >= current.value.end)) layout()
}
function prepare(step: number) {
  const page = current.value
  if (!page) return
  direction.value = step
  const number = page.number + step
  if (number < 0) adjacent.value = measure(page.index - 1, Infinity)
  else if (number === page.count) adjacent.value = measure(page.index + 1, 0)
  else adjacent.value = measure(page.index, number)
}
function settle(advance: boolean) {
  if (!adjacent.value) {
    if (advance) emit('notice', direction.value > 0 ? '已到全书末尾' : '已是全书开头')
    reset()
    return
  }
  commit = advance
  if (animation.value === 'none') { finish(); return }
  settling.value = true
  distance.value = advance ? -direction.value * 100 : 0
  timer = window.setTimeout(finish, 225)
}
async function turn(step: number) {
  if (settling.value) { finish(); await nextTick() }
  prepare(step)
  if (adjacent.value && animation.value !== 'none') {
    await nextTick()
    viewport.value?.getBoundingClientRect()
  }
  settle(true)
}
function transform(incoming: boolean) {
  const forward = direction.value === 1
  const below = incoming === forward
  const fixed = animation.value === 'cover' && below
  const shift = fixed ? 0 : distance.value + (incoming ? direction.value * 100 : 0)
  return { transform: `translate3d(${shift}%,0,0)`, zIndex: below ? 0 : 1 }
}

let drag: { id: number; x: number; y: number; time: number; moved: boolean } | null = null
let tap: number | undefined
function press(event: PointerEvent) {
  tap = undefined
  const edges = getComputedStyle(viewport.value!)
  if (!event.isPrimary || !window.getSelection()?.isCollapsed || event.button !== 0 ||
    event.clientX < parseFloat(edges.paddingLeft) || event.clientX > window.innerWidth - parseFloat(edges.paddingRight) ||
    event.clientY < parseFloat(edges.paddingTop) || event.clientY > window.innerHeight - parseFloat(edges.paddingBottom)) {
    cancel()
    return
  }
  if (settling.value) finish()
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, moved: false }
}
function swipe(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !viewport.value) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (!drag.moved) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return
    if (Math.abs(dx) < Math.abs(dy) * 1.25 || event.timeStamp - drag.time > 400 || !window.getSelection()?.isCollapsed) { cancel(); return }
    drag.moved = true
    viewport.value.setPointerCapture(event.pointerId)
    prepare(dx < 0 ? 1 : -1)
  }
  if (animation.value !== 'none' && adjacent.value) {
    distance.value = -direction.value * Math.min(100, Math.max(0, -direction.value * dx / viewport.value.clientWidth * 100))
  }
}
function release(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !viewport.value) return
  const { x, time, moved } = drag
  drag = null
  const dx = event.clientX - x
  const elapsed = event.timeStamp - time
  if (moved) {
    settle(-direction.value * dx > viewport.value.clientWidth * .22 || (-direction.value * dx > 32 && elapsed < 280))
  } else if (elapsed < 400 && Math.abs(dx) < 10 && window.getSelection()?.isCollapsed) {
    tap = x / window.innerWidth
  }
}
// 触屏的 click 晚于 pointerup，等 click 再打开弹窗，避免同一次轻点落在遮罩上。
function click() {
  if (tap === undefined) return
  if (tap >= .3 && tap <= .7) emit('menu')
  else void turn(tap < .3 ? -1 : 1)
  tap = undefined
}
function cancel() {
  if (drag?.moved) settle(false)
  drag = null
}

const resize = new ResizeObserver(() => layout())
function onFontsLoaded() { layout(true) }
onMounted(() => {
  reduced.addEventListener('change', syncMotion)
  resize.observe(probes.value!)
  document.fonts.addEventListener('loadingdone', onFontsLoaded)
  layout()
})
onBeforeUnmount(() => {
  reduced.removeEventListener('change', syncMotion)
  resize.disconnect()
  document.fonts.removeEventListener('loadingdone', onFontsLoaded)
  reset()
})
watch([() => props.book.chapterIndex, () => props.settings.font_family, () => props.settings.font_size,
  () => props.settings.line_height, () => props.settings.paragraph_spacing, () => props.settings.letter_spacing,
  () => props.settings.page_margin], () => layout(), { flush: 'post' })
watch(() => props.offset, offset => {
  const page = current.value
  if (drag?.moved || settling.value) return
  if (!page || offset < page.start || offset >= page.end) layout()
}, { flush: 'post' })
defineExpose({ turn, current, pageLabel })
</script>

<template>
  <div ref="viewport" class="reader-pages" :class="{ settling, dragging: adjacent && !settling }"
    @click="click" @pointerdown="press" @pointermove="swipe" @pointerup="release" @pointercancel="cancel" @contextmenu="cancel">
    <div ref="probes" class="reader-measure" aria-hidden="true" inert>
      <ReaderText v-for="i in measuring" :key="i" :chapter="chapters[i]" :data-chapter="i" />
      <ReaderText v-for="i in batch" :key="'count' + i" :chapter="chapters[i]" :data-count="i" />
    </div>
    <div v-for="(page, i) in sheets" :key="i" class="sheet" :style="transform(i > 0)" :aria-hidden="i > 0" :inert="i > 0">
      <div class="sheet-heading">{{ chapters[page.index].title }}</div>
      <ReaderText :chapter="chapters[page.index]" :start="page.start" :end="page.end" :highlight="i ? null : highlight" />
      <div class="sheet-number" aria-label="全书页码">{{ label(page.index, page.number) }}</div>
    </div>
  </div>
</template>

<style scoped src="./ReaderPages.css"></style>
