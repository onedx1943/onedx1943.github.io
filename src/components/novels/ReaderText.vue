<script setup lang="ts">
import { computed } from 'vue'
import type { TextSpan } from '../../services/readerLayout'
import { paragraphs } from '../../services/readerLayout'
import type { NovelChapter } from '../../types/novel'

const props = withDefaults(defineProps<{
  chapter: NovelChapter
  start?: number
  end?: number
  highlight?: TextSpan | null
}>(), { start: -1, end: Infinity })

// 显示原书编号，避免前言、分卷或跳号时把目录序号当成章号。
const heading = computed(() => props.chapter.title.match(/^(第{1,2}[^章节節堂讲回集部分品卷\s]{1,12}[章节節堂讲回集部分品卷]+)[\s.、-]+(.+)$/))
const lines = computed(() => paragraphs(props.chapter.content))
const visible = computed(() => {
  const first = lines.value.findIndex(p => p.end > props.start)
  const result = []
  for (let i = first; i >= 0 && i < lines.value.length; i++) {
    const p = lines.value[i]
    if (p.start >= props.end) break
    const start = Math.max(props.start, p.start)
    const end = Math.min(props.end, p.end)
    result.push({ start, end, continued: start !== p.start, text: p.text.slice(start - p.start, end - p.start) })
  }
  return result
})
</script>

<template>
  <div class="reader-body">
    <div v-if="start < 0" class="chapter-start">
      <span v-if="heading">{{ heading[1] }}</span>
      <h2 :class="{ spoken: highlight?.start === -1 }">{{ heading?.[2] ?? chapter.title }}</h2>
    </div>
    <p v-for="p in visible" :key="p.start" :data-offset="p.start" :data-end="p.end" :class="{ continued: p.continued }">
      <template v-if="highlight && highlight.start < p.end && highlight.end > p.start">{{ p.text.slice(0, Math.max(0, highlight.start - p.start)) }}<mark class="spoken">{{ p.text.slice(Math.max(0, highlight.start - p.start), highlight.end - p.start) }}</mark>{{ p.text.slice(highlight.end - p.start) }}</template>
      <template v-else>{{ p.text }}</template>
    </p>
  </div>
</template>

<style scoped src="./ReaderText.css"></style>
