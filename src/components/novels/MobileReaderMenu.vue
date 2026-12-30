<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ChartPie, ChevronLeft, List, Moon, Music2, Pause, Play, Sun } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook, NovelChapter } from '../../types/novel'
import IconButton from '../common/IconButton.vue'
import ReadingSettings from '../settings/ReadingSettings.vue'
import BookReadingStats from './BookReadingStats.vue'
import ReaderBookMenu from './ReaderBookMenu.vue'
import ReaderListeningControls from './ReaderListeningControls.vue'
import ReaderListeningIcon from './ReaderListeningIcon.vue'
import ReaderNavigation from './ReaderNavigation.vue'
import ReaderProgress from './ReaderProgress.vue'

const props = defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  pageLabel: string
  offset: number
  following: boolean
  listening: boolean
}>()
const emit = defineEmits<{
  close: []
  selectChapter: [index: number, offset?: number, end?: number]
  listen: []
  follow: []
  listenHere: []
  listeningSettings: []
  remove: []
}>()
const dialog = ref<HTMLDialogElement | null>(null)
const origin = document.activeElement
const visible = ref(true)
let openSettingsAfterClose = false
type Pane = 'catalog' | 'progress' | 'settings' | 'listening'
const pane = ref<Pane | null>(null)
const paneContent = ref<HTMLElement | null>(null)
const paneHeight = ref(0)
const { settings, error: settingsError, toggleNight } = useReadingSettings()
const { track, state: musicState, toggle: toggleMusic } = useMusicPlayer()
const musicInfo = computed(() => track.value && getMusicDisplayInfo(track.value))
const { error, availabilityError, speaking } = useSpeechPlayer()
const night = computed(() => settings.value.bg_color === '#181a1b')
const title = computed(() => getNovelDisplayInfo(props.book.title).title)
const problem = computed(() => (props.listening && error.value) || availabilityError.value)

// 只让外层过渡高度，目录按展开后的可视区域定位，切换时新旧面板不叠加高度。
watch(paneContent, (content, _, onCleanup) => {
  if (!content) {
    paneHeight.value = 0
    return
  }
  const resize = new ResizeObserver(([entry]) => { paneHeight.value = entry.contentRect.height })
  resize.observe(content)
  onCleanup(() => resize.disconnect())
}, { flush: 'post' })

function togglePane(next: Pane) {
  pane.value = pane.value === next ? null : next
}

function dismiss() {
  if (pane.value) pane.value = null
  else visible.value = false
}

function close() {
  visible.value = false
}
defineExpose({ dismiss, close })

function openListeningSettings() {
  openSettingsAfterClose = true
  visible.value = false
}

function finishClose() {
  // 等工具栏退场后再把焦点交给听书设置。
  dialog.value?.close()
  if (document.activeElement === document.body && origin instanceof HTMLElement && origin.isConnected) {
    origin.focus({ preventScroll: true })
  }
  if (openSettingsAfterClose) emit('listeningSettings')
  else emit('close')
}

function jump(index: number, start: number, end?: number) {
  emit('selectChapter', index, start, end)
  visible.value = false
}

function showMenu() {
  const element = dialog.value!
  const active = document.activeElement
  // 分页时保持正文可交互，上下滚动模式仍由模态菜单锁住背景。
  if (element.open) element.close()
  if (settings.value.mode === 'paged') element.show()
  else element.showModal()
  if (active instanceof HTMLElement && element.contains(active)) active.focus({ preventScroll: true })
}
onMounted(showMenu)
watch(() => settings.value.mode, showMenu, { flush: 'post' })
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <Transition name="reader-menu" appear @after-leave="finishClose">
    <dialog v-show="visible" ref="dialog" class="mobile-reader-menu" :inert="!visible" aria-label="阅读菜单" closedby="closerequest" @cancel.prevent="dismiss" @click.stop @pointerdown.stop @pointerup.stop>
      <header class="reader-menu-heading">
        <RouterLink class="reader-menu-back glass-surface" :to="{ name: 'novels' }" aria-label="返回书架"><ChevronLeft :size="24" aria-hidden="true" /></RouterLink>
        <h2>{{ title }}</h2>
        <ReaderBookMenu class="reader-menu-options glass-surface" :book="book" @remove="emit('remove')" />
      </header>
      <button class="reader-menu-dismiss" type="button" aria-label="收起阅读菜单" autofocus @click="close" />
      <div class="reader-sheet glass-surface" :class="{ 'is-submenu': pane }">
        <p v-if="settingsError && pane !== 'settings'" class="menu-error" role="status">{{ settingsError }}</p>
        <div class="reader-pane" :style="{ height: paneHeight + 'px' }">
          <Transition name="reader-pane" @before-leave="el => el.setAttribute('inert', '')">
            <div v-if="pane" :key="pane" ref="paneContent" class="reader-pane-content" :class="{ 'is-catalog': pane === 'catalog' }">
              <template v-if="pane === 'catalog'">
                <h3 class="catalog-heading">{{ chapters[book.chapterIndex].title }}</h3>
                <ReaderNavigation compact :book="book" :chapters="chapters" :index="book.chapterIndex" :offset="offset" @jump="jump" />
              </template>
              <div v-else-if="pane === 'progress'" class="menu-progress-panel">
                <ReaderProgress :index="book.chapterIndex" :count="chapters.length" :label="pageLabel" @select="emit('selectChapter', $event)" />
                <BookReadingStats :book="book" />
              </div>
              <ReadingSettings v-else-if="pane === 'settings'" compact />
              <section v-else class="menu-listening" aria-label="听书控制">
                <div v-if="musicInfo" class="menu-audio">
                  <Music2 :size="18" aria-hidden="true" />
                  <span class="menu-audio-title">{{ musicInfo.title }}<span v-if="musicInfo.artist"> · {{ musicInfo.artist }}</span></span>
                  <IconButton plain :disabled="musicState === 'loading'" :label="musicState === 'playing' ? '暂停音乐' : '播放音乐'" @click="toggleMusic">
                    <Pause v-if="musicState === 'playing'" :size="18" fill="currentColor" aria-hidden="true" />
                    <Play v-else :size="18" fill="currentColor" aria-hidden="true" />
                  </IconButton>
                </div>
                <p v-if="problem" class="menu-error" role="status">{{ problem }}</p>
                <ReaderListeningControls :active="listening" :detached="!following" @start="emit('listen')"
                  @settings="openListeningSettings"
                  @return="emit('follow'); visible = false" @from-here="emit('listenHere'); visible = false" />
              </section>
            </div>
          </Transition>
        </div>
        <div class="menu-actions" role="group" aria-label="阅读工具">
          <button type="button" aria-label="目录" :aria-expanded="pane === 'catalog'" @click="togglePane('catalog')"><List aria-hidden="true" /></button>
          <button type="button" aria-label="进度" :aria-expanded="pane === 'progress'" @click="togglePane('progress')"><ChartPie class="menu-progress" :size="23" aria-hidden="true" /></button>
          <button type="button" aria-label="排版" :aria-expanded="pane === 'settings'" @click="togglePane('settings')"><span class="menu-type" aria-hidden="true">Aa</span></button>
          <button type="button" :aria-label="night ? '日间' : '夜间'" @click="toggleNight().ok && (visible = false)">
            <Sun v-if="night" :size="23" aria-hidden="true" /><Moon v-else :size="23" aria-hidden="true" />
          </button>
          <button type="button" aria-label="听书" :aria-expanded="pane === 'listening'" @click="togglePane('listening')">
            <ReaderListeningIcon :active="pane === 'listening'" :playing="listening && speaking" />
          </button>
        </div>
      </div>
    </dialog>
  </Transition>
</template>

<style scoped src="./MobileReaderMenu.css"></style>
