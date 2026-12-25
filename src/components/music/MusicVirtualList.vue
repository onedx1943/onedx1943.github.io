<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { defaultRangeExtractor, measureElement, useVirtualizer, useWindowVirtualizer, type Range } from '@tanstack/vue-virtual'
import type { MusicTrack } from '../../types/music'

const props = defineProps<{ tracks: readonly MusicTrack[]; label: string; rowHeight: number; page?: boolean }>()
const viewport = ref<HTMLElement | null>(null)
const margin = ref(0)
const focused = ref<number>()
const keyFor = computed(() => {
  const tracks = props.tracks
  return (index: number) => tracks[index].id
})

// 保留焦点行和它的相邻行，让滚动后继续按 Tab 仍能按曲目顺序移动。
const rangeExtractor = computed(() => {
  const index = focused.value
  if (index === undefined) return defaultRangeExtractor
  return (range: Range) => {
    const indices = defaultRangeExtractor(range)
    for (const i of [index - 1, index, index + 1]) {
      if (i >= 0 && i < range.count && !indices.includes(i)) indices.push(i)
    }
    return indices.sort((a, b) => a - b)
  }
})
const options = computed(() => ({
  count: props.tracks.length,
  getItemKey: keyFor.value,
  estimateSize: () => props.rowHeight,
  // 全屏播放时 AppShell 会隐藏工作区，不能用零行高推算可见范围。
  measureElement: (...args: Parameters<typeof measureElement<HTMLElement>>) => measureElement(...args) || props.rowHeight,
  overscan: 5,
  rangeExtractor: rangeExtractor.value,
  scrollMargin: margin.value,
}))
const virtualizer = props.page
  ? useWindowVirtualizer<HTMLElement>(options)
  : useVirtualizer<HTMLElement, HTMLElement>(computed(() => ({ ...options.value, getScrollElement: () => viewport.value })))

// 歌单随页面滚动，歌单头、同步提示与断点变化都会改变列表起点。
let observer: ResizeObserver | undefined
function updateMargin() {
  if (viewport.value?.offsetWidth) margin.value = Math.round(viewport.value.getBoundingClientRect().top + window.scrollY)
}
onMounted(() => {
  if (!props.page) return
  updateMargin()
  observer = new ResizeObserver(updateMargin)
  observer.observe(document.body)
  window.addEventListener('resize', updateMargin)
})
onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('resize', updateMargin)
})

function focusRow(event: FocusEvent, index: number) {
  focused.value = index
  if (event.target instanceof HTMLElement && event.target.matches(':focus-visible') && !event.target.closest('[popover]')) {
    (event.currentTarget as HTMLElement).scrollIntoView({ block: 'nearest' })
  }
}
</script>

<template>
  <div ref="viewport" class="track-viewport" :class="{ 'is-page': page }" @focusout="focused = undefined">
    <ol class="track-space" :aria-label="label" :style="{ height: virtualizer.getTotalSize() + 'px' }">
      <li v-for="row in virtualizer.getVirtualItems()" :key="tracks[row.index].id" :data-index="row.index"
        :ref="node => virtualizer.measureElement(node as HTMLElement | null)"
        :aria-posinset="row.index + 1" :aria-setsize="tracks.length"
        :style="{ transform: 'translateY(' + (row.start - margin) + 'px)' }" @focusin="focusRow($event, row.index)">
        <slot :track="tracks[row.index]" :index="row.index" />
      </li>
    </ol>
  </div>
</template>

<style scoped src="./MusicVirtualList.css"></style>
