<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Bookmark, ChevronLeft, ChevronRight, Headphones, List, Moon, Music2, Pause, Play, RotateCcw, Settings, Sun, X } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook, NovelChapter } from '../../types/novel'
import IconButton from '../common/IconButton.vue'
import ReadingSettings from '../settings/ReadingSettings.vue'
import ReaderBookMenu from './ReaderBookMenu.vue'
import ReaderNavigation from './ReaderNavigation.vue'
import SleepTimer from '../player/SleepTimer.vue'

const props = defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  pageLabel: string
  offset: number
  following: boolean
  listening: boolean
  paused: boolean
}>()
const emit = defineEmits<{
  close: []
  selectChapter: [index: number, offset?: number, end?: number]
  listen: []
  toggleSpeech: []
  stopSpeech: []
  follow: []
  listenHere: []
  listeningSettings: []
  remove: []
}>()
const dialog = ref<HTMLDialogElement | null>(null)
const sheet = ref<HTMLElement | null>(null)
const visible = ref(true)
let openSettingsAfterClose = false
const pane = ref<'menu' | 'catalog' | 'bookmarks' | 'settings'>('menu')
const attempted = ref(false)
const { settings, error: settingsError, toggleNight } = useReadingSettings()
const { track, state: musicState, toggle: toggleMusic } = useMusicPlayer()
const { state, error, availabilityError, book: speakingBook } = useSpeechPlayer()
const night = computed(() => settings.value.bg_color === '#181a1b')
const title = computed(() => getNovelDisplayInfo(props.book.title).title)
const problem = computed(() => props.listening ? error.value || availabilityError.value : attempted.value && availabilityError.value)
const speechAction = computed(() => {
  if (!props.listening) return '听书'
  if (state.value === 'loading') return '准备中'
  if (state.value === 'ended') return '重听'
  if (state.value === 'error') return '重试'
  return props.paused ? '继续' : '暂停'
})

function play() {
  attempted.value = true
  if (availabilityError.value && (!props.listening || state.value !== 'playing')) return
  if (props.listening) emit('toggleSpeech')
  else {
    // 开始听书会增加播放控制行，退场时保留点击前的工具栏高度。
    if (sheet.value) sheet.value.style.height = `${sheet.value.offsetHeight}px`
    emit('listen')
    visible.value = false
  }
}

function show(next: typeof pane.value) {
  if (!visible.value) return
  const previous = pane.value
  pane.value = next
  void nextTick(() => {
    const selector = next === 'menu' ? `[data-open="${previous}"]` : 'button'
    sheet.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  })
}

function openListeningSettings() {
  openSettingsAfterClose = true
  visible.value = false
}

function finishClose() {
  // 原生弹窗退场前保持模态，关闭后才能将焦点交给听书设置。
  dialog.value?.close()
  if (openSettingsAfterClose) emit('listeningSettings')
  else emit('close')
}

function jump(index: number, start: number, end?: number) {
  emit('selectChapter', index, start, end)
  visible.value = false
}

onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <Transition name="reader-menu" appear @after-leave="finishClose">
    <dialog v-show="visible" ref="dialog" class="mobile-reader-menu" :inert="!visible" aria-label="阅读菜单" @cancel.prevent="pane === 'menu' ? visible = false : show('menu')" @keydown.stop @click.stop @pointerdown.stop @pointerup.stop>
      <header class="reader-menu-heading">
        <RouterLink class="reader-menu-back glass-surface" :to="{ name: 'novels' }" aria-label="返回书架"><ChevronLeft :size="24" aria-hidden="true" /></RouterLink>
        <h2>{{ title }}</h2>
        <div class="reader-menu-options glass-surface">
          <IconButton plain label="听书设置" aria-controls="player-panel" @click="openListeningSettings"><Settings :size="23" aria-hidden="true" /></IconButton>
          <ReaderBookMenu :book="book" @remove="emit('remove')" />
        </div>
      </header>
      <button class="reader-menu-dismiss" type="button" aria-label="收起阅读菜单" autofocus @click="visible = false" />
      <Transition name="reader-pane" @before-leave="el => el.setAttribute('inert', '')">
        <div :key="pane" ref="sheet" class="reader-sheet glass-surface" :class="{ 'is-settings': pane === 'settings', 'is-submenu': pane !== 'menu' }">
          <section v-if="pane === 'catalog' || pane === 'bookmarks'" class="reader-menu-catalog" aria-label="书内导航">
            <div class="catalog-heading">
              <h3>{{ chapters[book.chapterIndex].title }}</h3>
              <button type="button" @click="show('menu')">返回</button>
            </div>
            <ReaderNavigation :book="book" :chapters="chapters" :index="book.chapterIndex" :offset="offset" :initial-tab="pane"
              @jump="jump" />
          </section>
          <ReadingSettings v-else-if="pane === 'settings'" compact @done="visible = false" />
          <div v-else class="reader-menu-tools">
            <p v-if="settingsError" class="menu-error" role="status">{{ settingsError }}</p>
            <div v-if="track" class="menu-audio">
              <Music2 :size="17" aria-hidden="true" />
              <span class="menu-audio-title">{{ getMusicDisplayInfo(track).title }}</span>
              <IconButton plain :disabled="musicState === 'loading'" :label="musicState === 'playing' ? '暂停音乐' : '播放音乐'" @click="toggleMusic">
                <Pause v-if="musicState === 'playing'" :size="18" aria-hidden="true" />
                <Play v-else :size="18" aria-hidden="true" />
              </IconButton>
            </div>
            <div v-if="problem" class="menu-audio">
              <p class="menu-error" role="status">{{ problem }}</p>
              <button type="button" @click="openListeningSettings">听书设置</button>
            </div>
            <div v-if="listening" class="menu-audio">
              <Headphones :size="17" aria-hidden="true" />
              <span class="menu-audio-title">{{ speakingBook?.chapterTitle }}</span>
              <template v-if="!following">
                <button type="button" @click="emit('follow'); visible = false">回到朗读处</button>
                <button type="button" :disabled="!!availabilityError" @click="emit('listenHere'); visible = false">从这里听</button>
              </template>
              <IconButton plain label="关闭听书" @click="emit('stopSpeech')"><X :size="19" aria-hidden="true" /></IconButton>
            </div>
            <SleepTimer v-if="listening" />
            <div class="menu-chapters">
              <button type="button" :disabled="book.chapterIndex === 0" @click="emit('selectChapter', book.chapterIndex - 1)"><ChevronLeft :size="17" aria-hidden="true" />上一章</button>
              <span>{{ pageLabel }}</span>
              <button type="button" :disabled="book.chapterIndex >= chapters.length - 1" @click="emit('selectChapter', book.chapterIndex + 1)">下一章<ChevronRight :size="17" aria-hidden="true" /></button>
            </div>
            <div class="menu-actions">
              <button type="button" data-open="catalog" @click="show('catalog')"><List aria-hidden="true" />目录</button>
              <button type="button" data-open="bookmarks" @click="show('bookmarks')"><Bookmark aria-hidden="true" />书签</button>
              <button type="button" data-open="settings" @click="show('settings')"><span class="menu-type" aria-hidden="true">Aa</span>排版</button>
              <button type="button" :aria-pressed="night" @click="toggleNight().ok && (visible = false)">
                <Sun v-if="night" aria-hidden="true" /><Moon v-else aria-hidden="true" />
                {{ night ? '日间' : '夜间' }}
              </button>
              <button type="button" :aria-label="listening ? speechAction + '听书' : '听书'" :disabled="state === 'loading'" :class="{ 'is-speaking': listening }" @click="play">
                <Headphones v-if="!listening || state === 'loading'" aria-hidden="true" />
                <RotateCcw v-else-if="state === 'ended' || state === 'error'" aria-hidden="true" />
                <Play v-else-if="paused" aria-hidden="true" />
                <Pause v-else aria-hidden="true" />
                {{ speechAction }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </dialog>
  </Transition>
</template>

<style scoped src="./MobileReaderMenu.css"></style>
