<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Captions, ListMusic, Pause, Play, Repeat, Repeat1, Settings, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useMusicLyrics } from '../../composables/useMusicLyrics'
import { useNowPlaying } from '../../composables/useNowPlaying'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import { MUSIC_RATES } from '../../services/musicSettings'
import type { MusicSettings } from '../../services/musicSettings'
import type { MusicTrack } from '../../types/music'
import AppSelect from '../common/AppSelect.vue'
import AppSlider from '../common/AppSlider.vue'
import MusicCollectDialog from '../music/MusicCollectDialog.vue'
import MusicCollectButton from '../music/MusicCollectButton.vue'
import MusicArtwork from '../music/MusicArtwork.vue'

const { track, state, currentTime, duration, error, cacheError, downloadProgress, settings, saveSettings, muted, toggleMuted, toggle, close, previous, next, seek } = useMusicPlayer()
const { currentLine } = useMusicLyrics()
const { expanded, toggle: toggleNowPlaying } = useNowPlaying()
const { activePanel, togglePanel, closePanel } = usePlayerPanel()
const collecting = ref<MusicTrack | null>(null)
const controlError = ref('')
watch(settings, () => { controlError.value = '' })
const trackInfo = computed(() => getMusicDisplayInfo(track.value ?? ''))
const rateOptions = MUSIC_RATES.map(value => ({ value, label: `${value}×` }))
const modes = ['list', 'single', 'random'] as const
const modeLabels = { list: '列表循环', single: '单曲循环', random: '随机播放' }
const nextMode = computed(() => modes[(modes.indexOf(settings.value.mode) + 1) % modes.length]!)
const modeLabel = computed(() => `${modeLabels[settings.value.mode]}，点击切换为${modeLabels[nextMode.value]}`)
const statusMessage = computed(() => {
  if (error.value || controlError.value || cacheError.value) return error.value || controlError.value || cacheError.value
  if (state.value === 'loading') return downloadProgress.value === null ? '正在载入…' : `下载中 ${Math.round(downloadProgress.value * 100)}%`
  return ''
})

function time(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${Math.floor(value % 60).toString().padStart(2, '0')}`
}

function savePlayback(patch: Partial<Pick<MusicSettings, 'volume' | 'rate' | 'mode'>>) {
  const result = saveSettings({ ...settings.value, ...patch })
  controlError.value = result.ok ? '' : result.error
}

function setRate(value: string | number) {
  savePlayback({ rate: Number(value) })
}

function closePlayer() {
  close()
  if (activePanel.value === 'queue' || activePanel.value === 'music-settings') closePanel()
  void nextTick(() => {
    if (activePanel.value) document.querySelector<HTMLElement>('#player-panel-heading')?.focus({ preventScroll: true })
    else document.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true })
  })
}
</script>

<template>
  <footer v-if="track" class="music-player" :class="{ 'is-expanded': expanded, 'glass-surface': !expanded }" aria-label="音乐播放器">
    <div class="music-player-track">
      <button class="music-player-art-button" type="button" aria-label="展开播放器" @click="toggleNowPlaying"><MusicArtwork :src="track.artwork" class="music-player-art" aria-hidden="true" /></button>
      <div class="music-player-copy">
        <RouterLink :to="{ name: 'music' }" :title="trackInfo.title">{{ trackInfo.title }}</RouterLink>
        <p v-if="trackInfo.artist && !statusMessage" :title="trackInfo.artist">{{ trackInfo.artist }}</p>
        <p v-if="statusMessage" class="music-player-status" :class="{ 'music-player-error': error || controlError || cacheError }" :title="statusMessage" role="status">{{ statusMessage }}</p>
      </div>
      <MusicCollectButton :track="track" @click="collecting = { ...track }" />
    </div>
    <div class="music-player-center">
      <p v-if="expanded && statusMessage" class="music-player-message" :class="{ 'music-player-error': error || controlError || cacheError }" role="status">{{ statusMessage }}</p>
      <p class="music-player-current-line" :title="currentLine">{{ currentLine }}</p>
      <div class="music-player-controls" aria-label="音乐播放控制" title="空格播放或暂停，上下键调音量，左右键调整进度">
        <button class="music-player-control music-player-mode" :class="{ 'is-active': settings.mode !== 'list' }" type="button" :aria-label="modeLabel" :title="modeLabel" @click="savePlayback({ mode: nextMode })"><Repeat1 v-if="settings.mode === 'single'" :size="20" aria-hidden="true" /><Shuffle v-else-if="settings.mode === 'random'" :size="20" aria-hidden="true" /><Repeat v-else :size="20" aria-hidden="true" /></button>
        <button class="music-player-control music-player-previous" type="button" aria-label="上一首" title="上一首" @click="previous"><SkipBack :size="20" aria-hidden="true" /></button>
        <button class="music-player-control music-player-play" type="button" :aria-busy="state === 'loading'" :aria-label="state === 'playing' ? '暂停音乐' : state === 'error' ? '重试音乐' : '播放音乐'" :disabled="state === 'loading'" @click="toggle"><Pause v-if="state === 'playing'" :size="22" fill="currentColor" aria-hidden="true" /><Play v-else :size="22" fill="currentColor" aria-hidden="true" /></button>
        <button class="music-player-control music-player-next" type="button" aria-label="下一首" title="下一首" @click="next"><SkipForward :size="20" aria-hidden="true" /></button>
        <button v-if="expanded" class="music-player-control" type="button" aria-label="播放队列" title="播放队列" :aria-expanded="activePanel === 'queue'" aria-controls="player-panel" @click="togglePanel('queue')"><ListMusic :size="23" aria-hidden="true" /></button>
        <button v-else class="music-player-control music-player-close" type="button" aria-label="关闭音乐播放器" title="关闭播放器并停止音乐" @click="closePlayer"><X :size="18" aria-hidden="true" /></button>
      </div>
      <div class="music-player-progress"><span>{{ time(currentTime) }}</span><AppSlider class="music-player-seek" :model-value="currentTime" :min="0" :max="duration || 0" :step="0.1" :disabled="!duration" aria-label="音乐播放进度" @update:model-value="seek" /><span>{{ time(duration) }}</span></div>
    </div>
    <div v-if="!expanded" class="music-player-secondary">
      <div class="music-player-volume">
        <button class="music-player-mute" type="button" :aria-label="muted ? '取消静音' : '静音'" :title="muted ? '取消静音' : '静音'" :aria-pressed="muted" @click="toggleMuted"><VolumeX v-if="muted || settings.volume === 0" :size="19" aria-hidden="true" /><Volume2 v-else :size="19" aria-hidden="true" /></button>
        <AppSlider class="music-player-volume-slider" :model-value="settings.volume" :min="0" :max="100" :step="1" aria-label="音乐音量" @update:model-value="savePlayback({ volume: $event })" />
      </div>
      <AppSelect class="music-player-rate" :model-value="settings.rate" :options="rateOptions" compact aria-label="播放倍速" @update:model-value="setRate" />
      <button class="music-player-panel-toggle" type="button" aria-label="查看完整歌词" title="歌词" :aria-expanded="expanded" aria-controls="music-now-playing" @click="toggleNowPlaying"><Captions :size="20" aria-hidden="true" /></button>
      <button class="music-player-panel-toggle" type="button" aria-label="播放队列" title="播放队列" :aria-expanded="activePanel === 'queue'" aria-controls="player-panel" @click="togglePanel('queue')"><ListMusic :size="20" aria-hidden="true" /></button>
      <button class="music-player-panel-toggle" type="button" aria-label="打开音乐设置" title="音乐设置" :aria-expanded="activePanel === 'music-settings'" aria-controls="player-panel" @click="togglePanel('music-settings')"><Settings :size="20" aria-hidden="true" /></button>
    </div>
  </footer>
  <MusicCollectDialog :open="collecting !== null" :track="collecting" @close="collecting = null" />
</template>

<style scoped src="./MusicPlayer.css"></style>
