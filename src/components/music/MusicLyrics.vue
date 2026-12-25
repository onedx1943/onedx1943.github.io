<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { Music2, RefreshCw } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useMusicLyrics } from '../../composables/useMusicLyrics'

const props = defineProps<{ switchable: boolean }>()
const emit = defineEmits<{ showCover: [] }>()
const { track, lyrics, lyricsLoading, lyricsError, reloadLyrics } = useMusicPlayer()
const { activeIndex, hasLyrics } = useMusicLyrics()
const viewport = ref<HTMLElement | null>(null)

function centerLine() {
  const container = viewport.value
  const current = container?.querySelector<HTMLElement>('[aria-current="true"]')
  if (container && current) container.scrollTop = current.offsetTop + (current.offsetHeight - container.clientHeight) / 2
}

const resize = new ResizeObserver(centerLine)
onMounted(() => resize.observe(viewport.value!))
onUnmounted(() => resize.disconnect())
watch([activeIndex, lyrics], centerLine, { flush: 'post' })
watch(() => track.value?.id, () => { if (viewport.value) viewport.value.scrollTop = 0 })

let pressed: { x: number; y: number } | null = null
function press(event: PointerEvent) {
  if (props.switchable) pressed = { x: event.clientX, y: event.clientY }
}

function showCover(event: MouseEvent | KeyboardEvent) {
  if (!props.switchable) return
  if (event instanceof MouseEvent && event.detail && (!pressed || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 9)) return
  event.preventDefault()
  emit('showCover')
}

function reload(event: MouseEvent) {
  // 加载时重试和刷新按钮会暂时移除，先保留歌词区的键盘焦点。
  if (document.activeElement === event.currentTarget) viewport.value?.focus({ preventScroll: true })
  void reloadLyrics()
}

defineExpose({ focus: (options?: FocusOptions) => viewport.value?.focus(options) })
</script>

<template>
  <section id="music-lyrics" class="music-lyrics" tabindex="-1" aria-label="当前歌曲歌词">
    <p v-if="track && lyricsError && hasLyrics" class="lyrics-error" role="status">{{ lyricsError }}</p>
    <div ref="viewport" class="lyrics-viewport" :aria-busy="lyricsLoading" tabindex="0" role="region"
      :aria-label="switchable ? '歌词内容，点按或按回车键返回封面' : '歌词内容'"
      @pointerdown="press" @pointercancel="pressed = null" @scroll="pressed = null" @click="showCover" @keydown.enter.self="showCover">
      <div v-if="!track" class="lyrics-state"><Music2 :size="28" aria-hidden="true" /><p>播放歌曲后查看歌词</p></div>
      <p v-else-if="lyricsLoading" class="lyrics-state" role="status">正在加载歌词…</p>
      <div v-else-if="lyricsError && !hasLyrics" class="lyrics-state lyrics-error"><p role="alert">{{ lyricsError }}</p><button type="button" class="button" @click.stop="reload">重试</button></div>
      <ol v-else-if="lyrics?.lines.length" class="lyrics-lines"><li v-for="(line, index) in lyrics.lines" :key="`${index}-${line.time}`" :class="{ current: activeIndex === index }" :aria-current="activeIndex === index ? 'true' : undefined">{{ line.text || '♪' }}</li></ol>
      <p v-else-if="lyrics?.plainText" class="lyrics-plain">{{ lyrics.plainText }}</p>
      <p v-else class="lyrics-state">暂无歌词</p>
    </div>
    <button v-if="track && !lyricsLoading && (!lyricsError || hasLyrics)" type="button" class="lyrics-reload" aria-label="重新加载歌词" title="重新加载歌词" @click="reload">
      <RefreshCw :size="16" aria-hidden="true" />
    </button>
  </section>
</template>

<style scoped src="./MusicLyrics.css"></style>
