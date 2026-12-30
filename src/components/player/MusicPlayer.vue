<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Captions, ChevronDown, ListMusic, LoaderCircle, Pause, Play, RotateCcw, Settings, SkipBack, SkipForward, Volume2, VolumeX, X } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useMusicLyrics } from '../../composables/useMusicLyrics'
import { useNowPlaying } from '../../composables/useNowPlaying'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import type { MusicSettings } from '../../services/musicSettings'
import type { MusicTrack } from '../../types/music'
import AppSlider from '../common/AppSlider.vue'
import MusicCollectDialog from '../music/MusicCollectDialog.vue'
import MusicCollectButton from '../music/MusicCollectButton.vue'
import MusicArtwork from '../music/MusicArtwork.vue'
import MusicModePicker, { musicModes } from '../music/MusicModePicker.vue'
import MusicRateSlider from '../music/MusicRateSlider.vue'

const { track, state, currentTime, duration, error, cacheError, downloadProgress, settings, saveSettings, muted, toggleMuted, toggle, close, previous, next, seek } = useMusicPlayer()
const { currentLine } = useMusicLyrics()
const { expanded, toggle: toggleNowPlaying } = useNowPlaying()
const { activePanel, togglePanel, closePanel } = usePlayerPanel()
const collecting = ref<MusicTrack | null>(null)
const controlError = ref('')
watch(settings, () => { controlError.value = '' })
const trackInfo = computed(() => getMusicDisplayInfo(track.value ?? ''))
const modeId = useId()
const rateId = useId()
const modeOpen = ref(false)
const rateOpen = ref(false)
const modePopup = ref<HTMLElement>()
const modeLabel = computed(() => `播放模式，当前${musicModes[settings.value.mode].label}`)
const playLabels = { idle: '播放音乐', paused: '播放音乐', playing: '暂停音乐', loading: '正在载入音乐', error: '重试音乐' }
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
  if (patch.mode && result.ok) modePopup.value?.hidePopover()
}

function expandPlayer(event: MouseEvent) {
  // Safari 轻触按钮时不会自动聚焦，展开前保留实际入口供收起时恢复。
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus({ preventScroll: true })
  toggleNowPlaying()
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
      <button class="music-player-art-button" type="button" aria-label="展开播放器" @click="expandPlayer"><MusicArtwork :key="track.id" :src="track.artwork" class="music-player-art" aria-hidden="true" /></button>
      <div class="music-player-copy">
        <RouterLink :to="{ name: 'music' }" :title="trackInfo.title"><span :key="track.id">{{ trackInfo.title }}</span></RouterLink>
        <p v-if="trackInfo.artist && !statusMessage" :key="track.id" :title="trackInfo.artist">{{ trackInfo.artist }}</p>
        <p v-if="statusMessage" class="music-player-status" :class="{ 'music-player-error': error || controlError || cacheError }" :title="statusMessage" role="status">
          <button v-if="error" type="button" class="music-player-retry" @click="toggle"><span>播放失败，</span>点按重试</button>
          <template v-else>{{ statusMessage }}</template>
        </p>
      </div>
      <MusicCollectButton :track="track" @click="collecting = { ...track }" />
    </div>
    <div class="music-player-center">
      <p v-if="expanded && statusMessage" class="music-player-message" :class="{ 'music-player-error': error || controlError || cacheError }" :title="statusMessage" role="status">{{ statusMessage }}</p>
      <p class="music-player-current-line" :title="currentLine">{{ currentLine }}</p>
      <div class="music-player-controls" aria-label="音乐播放控制" title="空格播放或暂停，上下键调音量，左右键调整进度">
        <button class="music-player-control music-player-mode icon-swap" type="button" :aria-label="modeLabel" :title="modeLabel"
          :aria-expanded="modeOpen" :aria-controls="modeId" :popovertarget="modeId">
          <component :is="musicModes[settings.mode].icon" :size="20" aria-hidden="true" />
        </button>
        <div :id="modeId" ref="modePopup" class="music-mode-popup glass-surface" popover="auto" title="" @toggle="modeOpen = $event.newState === 'open'">
          <MusicModePicker autofocus :model-value="settings.mode" @update:model-value="savePlayback({ mode: $event })" />
        </div>
        <button class="music-player-control music-player-previous" type="button" aria-label="上一首" title="上一首" @click="previous"><SkipBack :size="20" aria-hidden="true" /></button>
        <button class="music-player-control music-player-play icon-swap" type="button" :aria-busy="state === 'loading'" :aria-label="playLabels[state]"
          :aria-description="error || undefined" :disabled="state === 'loading'" @click="toggle">
          <LoaderCircle v-if="state === 'loading'" class="music-player-loading" :size="22" aria-hidden="true" />
          <RotateCcw v-else-if="state === 'error'" :size="22" aria-hidden="true" />
          <Pause v-else-if="state === 'playing'" :size="22" fill="currentColor" aria-hidden="true" />
          <Play v-else :size="22" fill="currentColor" aria-hidden="true" />
        </button>
        <button class="music-player-control music-player-next" type="button" aria-label="下一首" title="下一首" @click="next"><SkipForward :size="20" aria-hidden="true" /></button>
        <button v-if="expanded" class="music-player-control" type="button" aria-label="播放队列" title="播放队列" :aria-expanded="activePanel === 'queue'" aria-controls="player-panel" @click="togglePanel('queue')"><ListMusic :size="23" aria-hidden="true" /></button>
        <button v-else class="music-player-control music-player-close" type="button" aria-label="关闭音乐播放器" title="关闭播放器并停止音乐" @click="closePlayer"><X :size="18" aria-hidden="true" /></button>
      </div>
      <div class="music-player-progress"><span>{{ time(currentTime) }}</span><AppSlider class="music-player-seek" :model-value="currentTime" :min="0" :max="duration || 0" :step="0.1" :disabled="!duration" aria-label="音乐播放进度" @update:model-value="seek" /><span>{{ time(duration) }}</span></div>
    </div>
    <div v-show="!expanded" class="music-player-secondary">
      <div class="music-player-volume">
        <button class="music-player-mute icon-swap" type="button" :aria-label="muted ? '取消静音' : '静音'" :title="muted ? '取消静音' : '静音'" :aria-pressed="muted" @click="toggleMuted"><VolumeX v-if="muted || settings.volume === 0" :size="19" aria-hidden="true" /><Volume2 v-else :size="19" aria-hidden="true" /></button>
        <AppSlider class="music-player-volume-slider" :model-value="settings.volume" :min="0" :max="100" :step="1" aria-label="音乐音量" @update:model-value="savePlayback({ volume: $event })" />
      </div>
      <button type="button" class="music-player-rate" :aria-label="`播放倍速，当前 ${settings.rate} 倍`" title="播放倍速"
        :aria-expanded="rateOpen" :aria-controls="rateId" :popovertarget="rateId">
        {{ settings.rate }}×<ChevronDown :size="14" aria-hidden="true" />
      </button>
      <div :id="rateId" class="music-rate-popup glass-surface" popover="auto" @toggle="rateOpen = $event.newState === 'open'">
        <MusicRateSlider autofocus :model-value="settings.rate" @update:model-value="savePlayback({ rate: $event })" />
      </div>
      <button class="music-player-panel-toggle" type="button" aria-label="查看完整歌词" title="歌词" :aria-expanded="expanded" aria-controls="music-now-playing" @click="expandPlayer"><Captions :size="20" aria-hidden="true" /></button>
      <button class="music-player-panel-toggle" type="button" aria-label="播放队列" title="播放队列" :aria-expanded="activePanel === 'queue'" aria-controls="player-panel" @click="togglePanel('queue')"><ListMusic :size="20" aria-hidden="true" /></button>
      <button class="music-player-panel-toggle" type="button" aria-label="打开音乐设置" title="音乐设置" :aria-expanded="activePanel === 'music-settings'" aria-controls="player-panel" @click="togglePanel('music-settings')"><Settings :size="20" aria-hidden="true" /></button>
    </div>
    <MusicCollectDialog :open="collecting !== null" :track="collecting" @close="collecting = null" />
  </footer>
</template>

<style scoped src="./MusicPlayer.css"></style>
