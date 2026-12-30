<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppSidebar from './AppSidebar.vue'
import SpeechPlayer from '../player/SpeechPlayer.vue'
import MusicPlayer from '../player/MusicPlayer.vue'
import PlayerPanel from '../player/PlayerPanel.vue'
import MusicNowPlaying from '../music/MusicNowPlaying.vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { useSpeechMediaSession } from '../../composables/useSpeechMediaSession'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { useNowPlaying } from '../../composables/useNowPlaying'
import { useReadingMode } from '../../composables/useReadingMode'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import { useMusicDownloads } from '../../composables/useMusicDownloads'
import { useShellMotion } from '../../composables/useShellMotion'

const route = useRoute()
const mainContent = ref<HTMLElement | null>(null)
useShellMotion(mainContent)
const player = useSpeechPlayer()
const music = useMusicPlayer()
const { activePanel, closePanel } = usePlayerPanel()
const { expanded, visible: nowPlayingVisible, close: closeNowPlaying, finishClose: finishNowPlayingClose } = useNowPlaying()
const { immersive, exit: exitReadingMode } = useReadingMode()
const { settings: readingSettings } = useReadingSettings()
// 书架只显示音乐标签的播放状态，播放器本身继续运行。
const showMusic = computed(() => !!music.track.value && (nowPlayingVisible.value || route.name !== 'novels'))
const reading = computed(() => route.name === 'novel-reader' && !nowPlayingVisible.value)
const hasSpeech = computed(() => player.book.value !== null)
const narrowPanel = ref(false)
const panelMedia = window.matchMedia('(max-width: 1099px)')
function updatePanelLayout() { narrowPanel.value = panelMedia.matches }
function retireDock(element: Element) {
  if (element instanceof HTMLElement) element.inert = true
}
function onMusicKey(event: KeyboardEvent) {
  if ((route.name !== 'music' && !expanded.value) || !music.track.value || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || activePanel.value) return
  if (document.querySelector('dialog[open], [popover]:popover-open, [data-app-select-content]')) return
  if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="slider"], [role="combobox"]')) return
  if (![' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
  event.preventDefault()
  if (event.key === ' ') { if (!event.repeat) music.toggle() }
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') music.seek(music.currentTime.value + (event.key === 'ArrowLeft' ? -2 : 1))
  else music.saveSettings({ ...music.settings.value, volume: Math.max(0, Math.min(100, music.settings.value.volume + (event.key === 'ArrowUp' ? 1 : -1))) })
}
function onEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && !event.defaultPrevented && !activePanel.value && !document.querySelector('dialog[open], [popover]:popover-open, [data-app-select-content]')) closeNowPlaying()
}
onMounted(() => { updatePanelLayout(); panelMedia.addEventListener('change', updatePanelLayout); document.addEventListener('keydown', onEscape); document.addEventListener('keydown', onMusicKey) })
onUnmounted(() => { panelMedia.removeEventListener('change', updatePanelLayout); document.removeEventListener('keydown', onEscape); document.removeEventListener('keydown', onMusicKey); closePanel(); closeNowPlaying(false); exitReadingMode() })
watch(() => route.fullPath, () => { closePanel(); closeNowPlaying(false); if (route.name !== 'novel-reader') exitReadingMode() })
watch(music.track, track => { if (!track) closeNowPlaying() })
watch(expanded, value => { if (value) exitReadingMode() })
player.initialize()
music.initialize()
useSpeechMediaSession()
useMusicLibrary().initialize()
onUnmounted(player.dispose)
onUnmounted(music.dispose)
onUnmounted(useMusicDownloads().cancelAll)
watch([music.track, music.state, () => route.meta.title], () => {
  const title = music.track.value && music.state.value !== 'idle'
    ? getMusicDisplayInfo(music.track.value).title : String(route.meta.title ?? '我的空间')
  document.title = title + ' · onedx'
}, { immediate: true })

function focusMainContent() {
  if (expanded.value) document.querySelector<HTMLElement>('#music-now-playing')?.focus()
  else mainContent.value?.focus()
}
</script>

<template>
  <a class="skip-link" href="#main-content" @click.prevent="focusMainContent">跳至主要内容</a>
  <div class="app-shell" :style="{ '--reader-background': readingSettings.bg_color }"
    :class="{
      'is-immersive': immersive,
      'is-now-playing': nowPlayingVisible,
      'is-music': route.name === 'music',
      'is-shelf': route.name === 'novels',
      'is-settings': route.name === 'settings',
      'is-reading': reading,
      'reading-dark': reading && readingSettings.bg_color === '#181a1b',
      'reading-light': reading && readingSettings.bg_color !== '#181a1b',
      'has-speech-player': hasSpeech,
      'has-music-player': showMusic,
      'has-both-players': hasSpeech && showMusic,
      'has-player-panel': activePanel !== null,
    }">
    <div class="ambient" aria-hidden="true"></div>
    <AppSidebar v-show="!immersive && route.name !== 'novel-reader' && !nowPlayingVisible" />
    <div v-show="!nowPlayingVisible" class="workspace" :inert="activePanel !== null && narrowPanel">
      <main id="main-content" ref="mainContent" class="main-content" tabindex="-1">
        <RouterView />
      </main>
    </div>
    <Transition v-if="nowPlayingVisible" appear name="now-playing" @after-leave="finishNowPlayingClose">
      <main v-if="expanded" class="now-playing-workspace" :inert="!expanded || (activePanel !== null && narrowPanel)"><MusicNowPlaying @close="closeNowPlaying" /></main>
    </Transition>
    <div v-show="!immersive">
      <Transition name="dock" @before-leave="retireDock">
        <SpeechPlayer v-if="hasSpeech" />
      </Transition>
      <Transition name="dock" @before-leave="retireDock">
        <MusicPlayer v-if="showMusic" />
      </Transition>
    </div>
    <PlayerPanel />
  </div>
</template>

<style scoped src="./AppShell.css"></style>
