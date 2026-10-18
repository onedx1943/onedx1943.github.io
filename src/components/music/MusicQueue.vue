<script setup lang="ts">
import { computed } from 'vue'
import { X } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { getMusicDisplayInfo } from '../../services/musicDisplay'
import MusicArtwork from './MusicArtwork.vue'

const { track, queue, playTrack, clearQueue, removeFromQueue } = useMusicPlayer()
const { closePanel } = usePlayerPanel()
const queueItems = computed(() => queue.value.map(item => ({ item, ...getMusicDisplayInfo(item) })))

function clear() {
  clearQueue()
  closePanel()
}
</script>

<template>
  <section class="music-queue" aria-label="播放队列内容">
    <p class="music-queue-count" aria-live="polite">{{ queue.length }} 首</p>
    <ul v-if="queue.length" class="music-queue-list">
      <li v-for="{ item, title, artist } in queueItems" :key="item.id">
        <button class="music-queue-play" type="button" :aria-current="item.id === track?.id ? 'true' : undefined" @click="playTrack(item)">
          <MusicArtwork :src="item.artwork" class="music-queue-art" aria-hidden="true" />
          <span class="music-queue-copy">
            <span class="music-queue-title">{{ title }}</span>
            <span class="music-queue-artist">{{ artist ? `${artist} · ` : '' }}{{ (item.size / 1024 / 1024).toFixed(2) }} MB</span>
          </span>
          <span v-if="item.id === track?.id" class="music-queue-current">当前</span>
        </button>
        <button class="music-queue-remove" type="button" :aria-label="`从队列移除 ${title}`" title="从队列移除" @click="removeFromQueue(item.id)"><X :size="16" aria-hidden="true" /></button>
      </li>
    </ul>
    <p v-else class="music-queue-empty">播放队列为空</p>
    <div class="music-queue-footer">
      <button class="music-queue-clear" type="button" :disabled="!queue.length" @click="clear">清空并停止播放</button>
    </div>
  </section>
</template>

<style scoped src="./MusicQueue.css"></style>
