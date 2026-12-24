<script setup lang="ts">
import { computed } from 'vue'
import { duration, useReadingTimes } from '../../composables/useReadingTimes'
import type { NovelBook } from '../../types/novel'

const props = defineProps<{ book: NovelBook }>()
const { timeFor, loaded, error } = useReadingTimes(() => props.book.id)
const time = computed(() => timeFor(props.book))
</script>

<template>
  <section class="book-reading-stats" aria-label="本书阅读统计">
    <dl>
      <div><dt>听读合计</dt><dd>{{ time ? duration(time.reading + time.listening) : '—' }}</dd></div>
      <div><dt>阅读时长</dt><dd>{{ time ? duration(time.reading) : '—' }}</dd></div>
      <div><dt>听书时长</dt><dd>{{ time ? duration(time.listening) : '—' }}</dd></div>
    </dl>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="loaded && !time">暂无时长记录</p>
  </section>
</template>

<style scoped src="./BookReadingStats.css"></style>
