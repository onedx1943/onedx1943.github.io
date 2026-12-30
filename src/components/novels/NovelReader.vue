<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Minimize, X } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import type { NovelBook, NovelChapter } from '../../types/novel'
import IconButton from '../common/IconButton.vue'
import BookCover from './BookCover.vue'
import ReaderBookMenu from './ReaderBookMenu.vue'
import RemoveBookDialog from './RemoveBookDialog.vue'
import ReaderPages from './ReaderPages.vue'
import ReaderText from './ReaderText.vue'
import MobileReaderMenu from './MobileReaderMenu.vue'
import NovelListening from './NovelListening.vue'
import { useReaderScroll } from '../../composables/useReaderScroll'
import { useReadingEnd } from '../../composables/useReadingEnd'
import { useReadingActivity } from '../../composables/useReadingActivity'
import { useNowPlaying } from '../../composables/useNowPlaying'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getReadingProgress, type TextSpan } from '../../services/readerLayout'
import { useReadingFonts } from '../../composables/useReadingFonts'
import ReaderNavigation from './ReaderNavigation.vue'
import NovelReaderToolbar from './NovelReaderToolbar.vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { useReadingMode } from '../../composables/useReadingMode'
import { usePlayerPanel } from '../../composables/usePlayerPanel'

const props = defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  following: boolean
  restoredAtStart: boolean
  saving: boolean
  saveError: string
}>()

const emit = defineEmits<{
  move: [index: number, offset: number]
  finish: []
  follow: []
  dismissRestore: []
  retrySave: []
  removed: [id: string]
}>()

const currentChapter = computed(() => props.chapters[props.book.chapterIndex])
const bookInfo = computed(() => getNovelDisplayInfo(props.book.title))
const { settings, initialize } = useReadingSettings()
const { immersive, toggle: toggleImmersive, exit: exitImmersive } = useReadingMode()
const { activePanel, togglePanel } = usePlayerPanel()
initialize()
const { family, initialize: initializeFonts } = useReadingFonts()
void initializeFonts()

const media = window.matchMedia('(max-width: 600px)')
const mobile = ref(media.matches)
const paged = computed(() => mobile.value && settings.value.mode === 'paged')
const menuOpen = ref(false)
const menu = ref<InstanceType<typeof MobileReaderMenu>>()
const removing = ref<NovelBook | null>(null)
const pages = ref<InstanceType<typeof ReaderPages> | null>(null)
const pageLabel = computed(() => paged.value ? pages.value?.pageLabel ?? '分页中…' : `第 ${props.book.chapterIndex + 1}/${props.chapters.length} 章`)
const player = useSpeechPlayer()
const listening = computed(() => player.book.value?.id === props.book.id)
const preparingVoice = computed(() => listening.value && player.preparing.value)
const tracking = computed(() => listening.value && props.following)
// 按章定时会自动把续听点移至下一章，不能把这个跳转算作读者翻页。
let chapterStop = false
watch(() => player.book.value?.chapterIndex, (index, previous) => {
  chapterStop = previous !== undefined && index === previous + 1 && player.state.value === 'paused'
})
watch([settings, mobile], () => { chapterStop = false })
const match = ref<TextSpan | null>(null)
const spoken = computed(() => listening.value && player.range.value?.chapterIndex === props.book.chapterIndex ? player.range.value : null)
const highlight = computed(() => match.value ?? spoken.value)
const displayOffset = computed(() => (tracking.value ? spoken.value?.cursor : null) ?? props.book.offset ?? -1)
const bookmarkOffset = computed(() => {
  const page = pages.value?.current
  if (match.value) return match.value.start
  return page && page.index === props.book.chapterIndex ? page.start : displayOffset.value
})
const progress = computed(() => getReadingProgress(props.chapters, props.book))
const prose = ref<HTMLElement | null>(null)
function move(index: number, offset: number) {
  chapterStop = false
  match.value = null
  emit('move', index, offset)
}
const scroll = useReaderScroll(prose, () => props.book.chapterIndex, displayOffset, tracking, move)
const notice = ref('')
let noticeTimer: number | undefined
function notify(message: string) {
  notice.value = message
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { notice.value = '' }, message.length > 16 ? 4500 : 1800)
}
watch(player.error, message => {
  if (message && mobile.value && listening.value && !menuOpen.value) notify(message)
})
function openMenu() {
  notice.value = ''
  scroll.record()
  menuOpen.value = true
}
function onProseClick(event: MouseEvent) {
  if (!mobile.value || !window.getSelection()?.isCollapsed || (event.target instanceof Element && event.target.closest('button'))) return
  const ratio = event.clientX / window.innerWidth
  if (ratio >= .3 && ratio <= .7) openMenu()
}

function startListening(exact = false, selected?: number) {
  player.start({ book: props.book, chapters: props.chapters }, selected ?? props.book.offset, exact)
  follow()
}
function follow() {
  match.value = null
  emit('follow')
}
watch(() => props.following, value => { if (value) match.value = null })
const selectedOffset = ref<number>()
function updateSelection() {
  selectedOffset.value = undefined
  const selection = window.getSelection()
  if (!selection?.rangeCount || selection.isCollapsed) return
  const range = selection.getRangeAt(0)
  const paragraph = range.startContainer.parentElement?.closest<HTMLElement>('.novel-reader p[data-offset]')
  if (!paragraph) return
  const before = document.createRange()
  before.selectNodeContents(paragraph)
  before.setEnd(range.startContainer, range.startOffset)
  selectedOffset.value = Number(paragraph.dataset.offset) + before.toString().length
}
function readSelection() {
  if (player.availabilityError.value) { notify(player.availabilityError.value); return }
  startListening(true, selectedOffset.value)
  window.getSelection()?.removeAllRanges()
}

// 分页正文由 ReaderPages 处理边缘翻页，滚动阅读仍保留纵向滑动。
const edgeInset = 16
function preventHistorySwipe(event: TouchEvent) {
  if (paged.value && !covered.value) return
  if (!event.cancelable || event.defaultPrevented || event.touches.length !== 1) return
  const x = event.touches[0].clientX
  if (x > edgeInset && x < window.innerWidth - edgeInset) return
  if (!window.getSelection()?.isCollapsed) return
  if (event.target instanceof Element && event.target.closest('p[data-offset], button, a, input, select, textarea, [contenteditable], [role="slider"], [role="combobox"]')) return
  event.preventDefault()
}

const readerStyle = computed(() => ({
  '--reader-edge': `${edgeInset}px`,
  '--reader-font': family.value,
  '--reader-leading': settings.value.line_height,
  '--reader-spacing': `${settings.value.paragraph_spacing}em`,
  '--reader-tracking': `${settings.value.letter_spacing}em`,
  '--reader-margin': `${settings.value.page_margin}px`,
  '--reader-size': settings.value.font_size,
  '--reader-background': settings.value.bg_color,
  '--reader-color': settings.value.color,
}))
const catalogDialog = ref<HTMLDialogElement | null>(null)
const catalog = ref<InstanceType<typeof ReaderNavigation> | null>(null)
const catalogOpen = ref(false)
const catalogMounted = ref(false)
const { visible: nowPlaying } = useNowPlaying()
const { track } = useMusicPlayer()
const covered = computed(() => menuOpen.value || !!removing.value || catalogMounted.value || !!activePanel.value || nowPlaying.value)
const finalChapter = computed(() => {
  const last = props.chapters.length - 1
  if (!paged.value) {
    for (let i = last; i >= 0; i--) if (/\S/.test(props.chapters[i].content)) return i
  }
  return last
})
useReadingActivity(() => covered.value ? null : props.book)
const checkEnd = useReadingEnd(prose,
  () => !props.book.finished && props.book.chapterIndex === finalChapter.value,
  () => {
    const page = pages.value?.current
    return !!page && page.index === props.book.chapterIndex && page.number + 1 === page.count
  },
  () => covered.value,
  () => listening.value && (player.state.value === 'playing' || (chapterStop && tracking.value && !scroll.manual)),
  () => emit('finish'),
)
watch([listening, track, immersive, notice, selectedOffset, () => props.restoredAtStart], checkEnd, { flush: 'post' })

async function openCatalog() {
  if (catalogOpen.value) { closeCatalog(); return }
  catalogMounted.value = true
  catalogOpen.value = true
  await nextTick()
  if (!catalogOpen.value || immersive.value) return
  catalogDialog.value?.show()
  await catalog.value?.scrollToCurrent()
}

function closeCatalog() {
  catalogOpen.value = false
}

function finishCatalogClose() {
  catalogDialog.value?.close()
  catalogMounted.value = false
}

function syncLayout() {
  mobile.value = media.matches
  menuOpen.value = false
  closeCatalog()
  if (mobile.value) finishCatalogClose()
  if (mobile.value && !immersive.value) toggleImmersive()
  else if (!mobile.value) exitImmersive()
}
// 浏览器工具栏跟随阅读纸色，离开阅读页后交还站点的日夜主题。
watch(() => settings.value.bg_color, (color, _, onCleanup) => {
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
  const initial = Array.from(metas, meta => meta.content)
  metas.forEach(meta => { meta.content = color })
  onCleanup(() => metas.forEach((meta, index) => { meta.content = initial[index] }))
}, { immediate: true })
watch(immersive, value => { if (value) closeCatalog() })
watch([immersive, settings, mobile, family], () => scroll.align(), { flush: 'post' })

function selectChapter(index: number, offset = -1, end?: number) {
  if (!props.chapters[index]) return
  closeCatalog()
  move(index, offset)
  if (end !== undefined) match.value = { start: offset, end }
  void nextTick(() => scroll.align())
}

function onReadingKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && (menuOpen.value || catalogOpen.value) && !event.defaultPrevented) {
    if (document.querySelector('dialog:modal, [popover]:popover-open, [data-app-select-content]')) return
    event.preventDefault()
    if (menu.value) menu.value.dismiss()
    else closeCatalog()
    return
  }
  if (!window.getSelection()?.isCollapsed || !immersive.value || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || activePanel.value) return
  if (document.querySelector('dialog[open], [popover]:popover-open, [data-app-select-content]')) return
  const target = event.target
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="combobox"]')) return
  if (event.key === 'Escape' && !mobile.value) { event.preventDefault(); exitImmersive() }
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    const step = event.key === 'ArrowLeft' ? -1 : 1
    if (paged.value) void pages.value?.turn(step)
    else selectChapter(props.book.chapterIndex + step)
  }
}
onMounted(() => {
  syncLayout()
  media.addEventListener('change', syncLayout)
  document.addEventListener('keydown', onReadingKey)
  document.addEventListener('selectionchange', updateSelection)
})
onBeforeUnmount(() => {
  finishCatalogClose()
  window.clearTimeout(noticeTimer)
  media.removeEventListener('change', syncLayout)
  document.removeEventListener('keydown', onReadingKey)
  document.removeEventListener('selectionchange', updateSelection)
  exitImmersive()
})
</script>

<template>
  <div class="novel-reader" :class="{ 'is-mobile': mobile, 'is-paged': paged, 'is-immersive': immersive, 'is-dark': settings.bg_color === '#181a1b' }"
    :style="readerStyle" @touchstart.capture="preventHistorySwipe">
    <Transition v-if="!mobile" name="reader-bars" @before-leave="el => el.setAttribute('inert', '')" @after-leave="checkEnd">
      <div v-if="!immersive" class="reader-tools">
        <header class="reader-heading glass-surface">
          <RouterLink class="reader-back" :to="{ name: 'novels' }" aria-label="返回书架"><ChevronLeft :size="20" aria-hidden="true" /><span>书架</span></RouterLink>
          <div class="reader-book-title">
            <h1>{{ bookInfo.title }}</h1>
            <p v-if="bookInfo.author" class="reader-author">{{ bookInfo.author }} 著</p>
          </div>
          <div class="reader-top-progress" role="progressbar" aria-label="全书进度" :aria-valuenow="progress">
            <span><i :style="{ transform: 'scaleX(' + progress / 100 + ')' }" /></span><small>{{ progress }}%</small>
          </div>
        </header>
        <NovelReaderToolbar
          :chapter-index="book.chapterIndex" :chapter-count="chapters.length"
          :catalog-open="catalogOpen" :settings-open="activePanel === 'reading-settings'"
          @catalog="openCatalog" @settings="togglePanel('reading-settings')"
          @toggle-immersive="toggleImmersive" @select-chapter="selectChapter"
        >
          <template #listening>
            <NovelListening :active="listening" :detached="!following" @start="startListening()"
              @from-here="startListening(true)" @return="follow" @panel-change="checkEnd" />
          </template>
          <template #book><ReaderBookMenu :book="book" @remove="removing = book" /></template>
        </NovelReaderToolbar>
      </div>
    </Transition>

    <button v-if="!mobile && immersive" class="reader-focus-exit" type="button" @click="exitImmersive"><Minimize :size="16" aria-hidden="true" />退出专注<span>Esc</span></button>

    <template v-if="mobile">
      <button v-if="!paged" type="button" class="mobile-running-head" aria-label="打开阅读菜单" @click="openMenu">
        <span>{{ currentChapter.title }}</span>
      </button>
      <footer v-if="!paged" class="mobile-running-foot">{{ pageLabel }}</footer>
      <MobileReaderMenu v-if="menuOpen" ref="menu" :book="book" :chapters="chapters" :page-label="pageLabel" :offset="bookmarkOffset" :following="following"
        :listening="listening"
        @close="menuOpen = false" @select-chapter="selectChapter" @listen="startListening()"
        @follow="follow" @listen-here="startListening(true)" @remove="removing = book"
        @listening-settings="menuOpen = false; togglePanel('listening-settings')" />
    </template>
    <RemoveBookDialog :book="removing" @close="removing = null" @removed="removing = null; emit('removed', $event)" />
    <Teleport to="body">
      <BookCover hidden class="reader-cover" :title="bookInfo.title" :author="bookInfo.author" :book-id="book.id" :cover-url="book.coverUrl" />
    </Teleport>
    <ReaderPages v-if="paged" ref="pages" :chapters="chapters" :book="book" :offset="displayOffset" :tracking="tracking"
      :settings="settings" :family="family" :highlight="highlight" :menu-open="menuOpen"
      @move="move" @menu="openMenu" @close-menu="menu?.close()" @notice="notify" />
    <div v-else class="reader-layout">
      <article class="reader-paper" :aria-label="currentChapter.title" @click="onProseClick">
        <div class="reader-prose">
          <div ref="prose">
            <ReaderText :chapter="currentChapter" :highlight="highlight" />
          </div>
          <nav class="reader-chapter-actions" aria-label="切换章节">
            <button
              class="button"
              type="button"
              :disabled="book.chapterIndex <= 0"
              @click="selectChapter(book.chapterIndex - 1)"
            >
              <ChevronLeft :size="17" aria-hidden="true" />上一章
            </button>
            <span>{{ book.chapterIndex + 1 }} / {{ chapters.length }}</span>
            <button
              class="button"
              type="button"
              :disabled="book.chapterIndex >= chapters.length - 1"
              @click="selectChapter(book.chapterIndex + 1)"
            >
              下一章<ChevronRight :size="17" aria-hidden="true" />
            </button>
          </nav>
          <div v-if="!mobile && !listening" class="reader-save-status" :class="{ 'reader-save-error': saveError }" role="status" aria-live="polite">
            <i v-if="!saving && !saveError" aria-hidden="true" />
            <p>{{ saveError || (saving ? '正在保存阅读进度…' : '阅读进度已保存') }}</p>
            <button v-if="saveError" class="button" type="button" :disabled="saving" @click="emit('retrySave')">重新保存</button>
          </div>
        </div>
      </article>
    </div>

    <div v-if="restoredAtStart || ((mobile || listening) && saveError) || notice || preparingVoice || selectedOffset !== undefined" class="reader-feedback" role="status">
      <template v-if="restoredAtStart">正文已更改，已回到本章开头。<button type="button" @click="emit('dismissRestore')">知道了</button></template>
      <template v-else-if="saveError">{{ saveError }}<button type="button" :disabled="saving" @click="emit('retrySave')">重试</button></template>
      <template v-else-if="notice">{{ notice }}</template>
      <template v-else-if="preparingVoice">正在准备内置语音…</template>
      <button v-else type="button" @pointerdown.prevent @click="readSelection">从选中处听</button>
    </div>

    <Transition v-if="!mobile" name="reader-catalog" @after-leave="finishCatalogClose">
      <dialog
        v-show="catalogOpen"
        :inert="!catalogOpen"
        ref="catalogDialog"
        id="reader-catalog"
        class="reader-catalog-dialog glass-surface"
        aria-modal="false"
        aria-labelledby="reader-mobile-catalog-heading"
        @cancel.prevent="closeCatalog"
      >
        <div class="reader-dialog-heading">
          <div><h2 id="reader-mobile-catalog-heading">{{ bookInfo.title }}</h2></div>
          <IconButton plain label="关闭章节目录" @click="closeCatalog">
            <X :size="20" aria-hidden="true" />
          </IconButton>
        </div>
        <ReaderNavigation
          v-if="catalogMounted"
          ref="catalog"
          :book="book"
          :chapters="chapters"
          :index="book.chapterIndex"
          :offset="bookmarkOffset"
          @jump="selectChapter"
        />
        <div class="reader-catalog-footer"><span>第 {{ book.chapterIndex + 1 }} / {{ chapters.length }} 章</span><span>{{ progress }}%</span></div>
      </dialog>
    </Transition>
  </div>
</template>

<style scoped src="./NovelReader.css"></style>
