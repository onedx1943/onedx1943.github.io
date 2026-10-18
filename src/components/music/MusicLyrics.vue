<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { Music2, RefreshCw } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { useMusicLyrics } from '../../composables/useMusicLyrics'

const { track, lyrics, lyricsLoading, lyricsError, reloadLyrics } = useMusicPlayer()
const { activeIndex, hasLyrics } = useMusicLyrics()
const viewport = ref<HTMLElement | null>(null)

watch([activeIndex, lyrics], async () => {
  await nextTick()
  const current = viewport.value?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!current || !viewport.value) return
  const container = viewport.value
  const offset = current.getBoundingClientRect().top - container.getBoundingClientRect().top
  container.scrollTop += offset - container.clientHeight / 2 + current.clientHeight / 2
}, { immediate: true })
watch(() => track.value?.id, () => { if (viewport.value) viewport.value.scrollTop = 0 })
</script>

<template>
  <section id="music-lyrics" class="music-lyrics" tabindex="-1" aria-label="当前歌曲歌词">
    <header class="lyrics-heading"><h2>歌词 · LYRICS</h2><span>自动滚动</span></header>
    <p v-if="track && lyricsError && hasLyrics" class="lyrics-error" role="status">{{ lyricsError }}</p>
    <div ref="viewport" class="lyrics-viewport" :aria-busy="lyricsLoading" tabindex="0" aria-label="歌词内容">
      <div v-if="!track" class="lyrics-state"><Music2 :size="28" aria-hidden="true" /><p>播放歌曲后查看歌词</p></div>
      <p v-else-if="lyricsLoading" class="lyrics-state" role="status">正在加载歌词…</p>
      <div v-else-if="lyricsError && !hasLyrics" class="lyrics-state lyrics-error"><p role="alert">{{ lyricsError }}</p><button type="button" class="button button-secondary" @click="reloadLyrics">重试</button></div>
      <ol v-else-if="lyrics?.lines.length" class="lyrics-lines"><li v-for="(line, index) in lyrics.lines" :key="`${index}-${line.time}`" :class="{ current: activeIndex === index }" :aria-current="activeIndex === index ? 'true' : undefined">{{ line.text || '♪' }}</li></ol>
      <p v-else-if="lyrics?.plainText" class="lyrics-plain">{{ lyrics.plainText }}</p>
      <p v-else class="lyrics-state">暂无歌词</p>
    </div>
    <footer v-if="track" class="lyrics-footer"><span>歌词来自公开仓库</span><button type="button" :disabled="lyricsLoading" @click="reloadLyrics"><RefreshCw :size="13" aria-hidden="true" />重新加载</button></footer>
  </section>
</template>

<style scoped src="./MusicLyrics.css"></style>
