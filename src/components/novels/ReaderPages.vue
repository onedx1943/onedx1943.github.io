<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { firstOffset, textRect, type TextSpan } from '../../services/readerLayout'
import type { NovelChapter } from '../../types/novel'
import type { ReadingSettings } from '../../services/readingSettings'
import ReaderText from './ReaderText.vue'

const props = defineProps<{
  chapters: NovelChapter[]
  index: number
  offset: number
  settings: ReadingSettings
  highlight?: TextSpan | null
}>()
const emit = defineEmits<{
  move: [index: number, offset: number]
  menu: []
  pages: [page: number, count: number]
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
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduceMotion = ref(reduced.matches)
function syncMotion() { reduceMotion.value = reduced.matches }
const animation = computed(() => reduceMotion.value ? 'none' : props.settings.animation)
const measuring = computed(() => {
  const pages = [props.index]
  if (current.value?.number === 0 && props.index > 0) pages.push(props.index - 1)
  if (current.value && current.value.number === current.value.count - 1 && props.index + 1 < props.chapters.length) pages.push(props.index + 1)
  return pages
})

// 使用与正文完全相同的字体、宽高和段距分栏。仅查当前页和邻页的原文范围。
function measure(index: number, number?: number): Page | undefined {
  const columns = probes.value?.querySelector<HTMLElement>(`[data-chapter="${index}"]`)
  if (!columns?.clientWidth || !columns.clientHeight) return
  const width = columns.getBoundingClientRect().width
  const left = columns.getBoundingClientRect().left
  const count = Math.max(1, Math.round(columns.scrollWidth / width))
  const position = number ?? (props.offset < 0 ? 0 : Math.floor((textRect(columns, props.offset).left - left + .5) / width))
  const page = Math.min(count - 1, Math.max(position, 0))
  const boundary = (n: number) => firstOffset(columns, rect => rect.left >= left + n * width - .5)
  const start = page === 0 ? -1 : boundary(page)
  const end = page === count - 1 ? props.chapters[index].content.length : boundary(page + 1)
  return { index, number: page, count, start, end }
}

function display(page: Page) {
  current.value = page
  emit('pages', page.number + 1, page.count)
}

function layout() {
  drag = null
  reset()
  const page = measure(props.index)
  if (page) display(page)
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
    display(next)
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
  if (!event.isPrimary || !window.getSelection()?.isCollapsed || event.button !== 0 || event.clientX < 16 || event.clientX > window.innerWidth - 16) {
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

const resize = new ResizeObserver(layout)
onMounted(() => {
  reduced.addEventListener('change', syncMotion)
  resize.observe(viewport.value!)
  document.fonts.addEventListener('loadingdone', layout)
  layout()
})
onBeforeUnmount(() => {
  reduced.removeEventListener('change', syncMotion)
  resize.disconnect()
  document.fonts.removeEventListener('loadingdone', layout)
  reset()
})
watch([() => props.settings, () => props.index], layout, { flush: 'post' })
watch(() => props.offset, offset => {
  const page = current.value
  if (drag?.moved || settling.value) return
  if (!page || offset < page.start || offset >= page.end) layout()
}, { flush: 'post' })
defineExpose({ turn })
</script>

<template>
  <div ref="viewport" class="reader-pages" :class="{ settling, dragging: adjacent && !settling }"
    @click="click" @pointerdown="press" @pointermove="swipe" @pointerup="release" @pointercancel="cancel" @contextmenu="cancel">
    <div ref="probes" class="reader-measure" aria-hidden="true" inert>
      <ReaderText v-for="i in measuring" :key="i" :chapter="chapters[i]" :data-chapter="i" />
    </div>
    <div v-if="current" class="sheet" :style="transform(false)">
      <ReaderText :chapter="chapters[current.index]" :start="current.start" :end="current.end" :highlight="highlight" />
    </div>
    <div v-if="adjacent && animation !== 'none'" class="sheet" :style="transform(true)" aria-hidden="true" inert>
      <ReaderText :chapter="chapters[adjacent.index]" :start="adjacent.start" :end="adjacent.end" />
    </div>
  </div>
</template>

<style scoped src="./ReaderPages.css"></style>
