<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ChartPie, ChevronLeft, List, Moon, Music2, Pause, Play, Settings, Sun } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook, NovelChapter } from '../../types/novel'
import IconButton from '../common/IconButton.vue'
import ReadingSettings from '../settings/ReadingSettings.vue'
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
const catalogButton = ref<HTMLButtonElement | null>(null)
const catalog = ref<HTMLElement | null>(null)
const visible = ref(true)
let openSettingsAfterClose = false
type Pane = 'progress' | 'settings' | 'listening'
const pane = ref<Pane | null>(null)
const catalogOpen = ref(false)
const { settings, error: settingsError, toggleNight } = useReadingSettings()
const { track, state: musicState, toggle: toggleMusic } = useMusicPlayer()
const { error, availabilityError } = useSpeechPlayer()
const night = computed(() => settings.value.bg_color === '#181a1b')
const title = computed(() => getNovelDisplayInfo(props.book.title).title)
const problem = computed(() => (props.listening && error.value) || availabilityError.value)

function togglePane(next: Pane) {
  pane.value = pane.value === next ? null : next
}

async function showCatalog(open: boolean) {
  catalogOpen.value = open
  await nextTick()
  const target = open ? catalog.value?.querySelector('button') : catalogButton.value
  target?.focus({ preventScroll: true })
}

function dismiss() {
  if (catalogOpen.value) void showCatalog(false)
  else if (pane.value) pane.value = null
  else visible.value = false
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
    <dialog v-show="visible" ref="dialog" class="mobile-reader-menu" :inert="!visible" aria-label="阅读菜单" @cancel.prevent="dismiss" @keydown.stop @click.stop @pointerdown.stop @pointerup.stop>
      <header class="reader-menu-heading" :inert="catalogOpen">
        <RouterLink class="reader-menu-back glass-surface" :to="{ name: 'novels' }" aria-label="返回书架"><ChevronLeft :size="24" aria-hidden="true" /></RouterLink>
        <h2>{{ title }}</h2>
        <div class="reader-menu-options glass-surface">
          <IconButton plain label="听书设置" aria-controls="player-panel" @click="openListeningSettings"><Settings :size="23" aria-hidden="true" /></IconButton>
          <ReaderBookMenu :book="book" @remove="emit('remove')" />
        </div>
      </header>
      <button class="reader-menu-dismiss" type="button" aria-label="收起阅读菜单" :inert="catalogOpen" autofocus @click="visible = false" />
      <div class="reader-sheet glass-surface" :class="{ 'is-submenu': pane === 'settings' || pane === 'listening' }" :inert="catalogOpen">
        <p v-if="settingsError && pane !== 'settings'" class="menu-error" role="status">{{ settingsError }}</p>
        <Transition name="reader-pane" @before-leave="el => el.setAttribute('inert', '')">
          <div v-if="pane" :key="pane" class="reader-pane">
            <div class="reader-pane-content">
              <ReaderProgress v-if="pane === 'progress'" :index="book.chapterIndex" :count="chapters.length" :label="pageLabel" @select="emit('selectChapter', $event)" />
              <ReadingSettings v-else-if="pane === 'settings'" compact />
              <section v-else class="menu-listening" aria-label="听书控制">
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
                <ReaderListeningControls :active="listening" :detached="!following" @start="emit('listen')"
                  @return="emit('follow'); visible = false" @from-here="emit('listenHere'); visible = false" />
              </section>
            </div>
          </div>
        </Transition>
        <div class="menu-actions" role="group" aria-label="阅读工具">
          <button ref="catalogButton" type="button" aria-label="目录" :aria-expanded="catalogOpen" @click="showCatalog(true)"><List aria-hidden="true" /></button>
          <button type="button" aria-label="进度" :aria-expanded="pane === 'progress'" @click="togglePane('progress')"><ChartPie class="menu-progress" :size="23" aria-hidden="true" /></button>
          <button type="button" aria-label="排版" :aria-expanded="pane === 'settings'" @click="togglePane('settings')"><span class="menu-type" aria-hidden="true">Aa</span></button>
          <button type="button" :aria-label="night ? '日间' : '夜间'" @click="toggleNight().ok && (visible = false)">
            <Sun v-if="night" :size="23" aria-hidden="true" /><Moon v-else :size="23" aria-hidden="true" />
          </button>
          <button type="button" aria-label="听书" :aria-expanded="pane === 'listening'" @click="togglePane('listening')">
            <ReaderListeningIcon :active="pane === 'listening'" />
          </button>
        </div>
      </div>
      <Transition name="catalog-overlay" @before-leave="el => el.setAttribute('inert', '')">
        <div v-if="catalogOpen" class="catalog-overlay">
          <button class="reader-menu-dismiss" type="button" aria-label="收起书内导航" @click="showCatalog(false)" />
          <section ref="catalog" class="reader-sheet glass-surface is-submenu reader-menu-catalog" aria-label="书内导航">
            <h3 class="catalog-heading">{{ chapters[book.chapterIndex].title }}</h3>
            <ReaderNavigation :book="book" :chapters="chapters" :index="book.chapterIndex" :offset="offset" @jump="jump" />
          </section>
        </div>
      </Transition>
    </dialog>
  </Transition>
</template>

<style scoped src="./MobileReaderMenu.css"></style>
