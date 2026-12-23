<script setup lang="ts">
import { X } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import MusicTrackRow from './MusicTrackRow.vue'

const { track, state, queue, playTrack, toggle, clearQueue, removeFromQueue } = useMusicPlayer()
const { closePanel } = usePlayerPanel()

function clear() {
  clearQueue()
  closePanel()
}
</script>

<template>
  <section class="music-queue" aria-label="播放队列内容">
    <ul v-if="queue.length" class="music-queue-list">
      <MusicTrackRow v-for="item in queue" v-slot="{ title }" :key="item.id" :track="item"
        :current="item.id === track?.id" :playing="state === 'playing'" @play="item.id === track?.id ? toggle() : playTrack(item)">
        <button class="music-queue-remove" type="button" :aria-label="`从队列移除 ${title}`" title="从队列移除" @click="removeFromQueue(item.id)"><X :size="18" aria-hidden="true" /></button>
      </MusicTrackRow>
    </ul>
    <p v-else class="music-queue-empty">播放队列为空</p>
    <div class="music-queue-footer">
      <button class="music-queue-clear" type="button" :disabled="!queue.length" @click="clear">清空并停止播放</button>
    </div>
  </section>
</template>

<style scoped src="./MusicQueue.css"></style>
