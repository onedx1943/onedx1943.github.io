<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { Trash2, X } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import MusicTrackRow from './MusicTrackRow.vue'
import MusicVirtualList from './MusicVirtualList.vue'

const { track, state, queue, playTrack, toggle, clearQueue, removeFromQueue } = useMusicPlayer()
const { closePanel } = usePlayerPanel()
const panel = ref<HTMLElement | null>(null)

async function remove(id: string, index: number) {
  removeFromQueue(id)
  await nextTick()
  const next = Math.min(index, queue.value.length - 1)
  const button = panel.value?.querySelector<HTMLElement>(`[data-index="${next}"] .music-queue-remove`)
  const target = button ?? document.getElementById('player-panel-heading')
  target?.focus({ preventScroll: true })
}

function clear() {
  clearQueue()
  closePanel()
}
</script>

<template>
  <section ref="panel" class="music-queue" aria-label="播放队列内容">
    <MusicVirtualList v-if="queue.length" v-slot="{ track: item, index }" class="music-queue-list" label="播放队列" :tracks="queue" :row-height="62">
      <MusicTrackRow v-slot="{ title }" :track="item"
        :current="item.id === track?.id" :playing="state === 'playing'" @play="item.id === track?.id ? toggle() : playTrack(item)">
        <button class="music-queue-remove" type="button" :aria-label="`从队列移除 ${title}`" title="从队列移除" @click="remove(item.id, index)"><X :size="18" aria-hidden="true" /></button>
      </MusicTrackRow>
    </MusicVirtualList>
    <p v-else class="music-queue-empty">播放队列为空</p>
    <div class="music-queue-footer">
      <button class="music-queue-clear" type="button" :disabled="!queue.length" @click="clear"><Trash2 :size="17" aria-hidden="true" />清空并停止播放</button>
    </div>
  </section>
</template>

<style scoped src="./MusicQueue.css"></style>
