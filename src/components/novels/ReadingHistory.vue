<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import { readingTimes, type ReadingTime } from '../../services/readingActivity'
import type { NovelBook } from '../../types/novel'
import BookCover from './BookCover.vue'

const props = defineProps<{ books: NovelBook[] }>()
const times = shallowRef(new Map<string, ReadingTime>())
const error = ref('')
const loaded = ref(false)
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
const entries = computed(() => props.books.flatMap(book => {
  if (book.lastReadAt === null) return []
  const time = times.value.get(book.id)
  return [{
    book, title: getNovelDisplayInfo(book.title).title, lastRead: date.format(book.lastReadAt),
    time: time?.importedAt === book.importedAt ? time : undefined,
  }]
}))
const totals = computed(() => entries.value.reduce((sum, { time }) => ({
  reading: sum.reading + (time?.reading ?? 0),
  listening: sum.listening + (time?.listening ?? 0),
}), { reading: 0, listening: 0 }))

function duration(ms: number) {
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.floor(ms / 1000) % 60
  if (minutes >= 60) return `${Math.floor(minutes / 60)}小时${minutes % 60 ? (minutes % 60) + '分' : ''}`
  if (minutes) return `${minutes}分${seconds ? seconds + '秒' : '钟'}`
  return `${seconds}秒`
}

async function refresh() {
  try {
    const result = await readingTimes()
    times.value = result.times
    loaded.value = true
    error.value = result.saveFailed ? '部分听读时长未能保存。' : ''
  } catch {
    error.value = '暂时无法读取听读时长，请稍后重试。'
  }
}

let timer: number | undefined
watch(useSpeechPlayer().state, state => {
  window.clearInterval(timer)
  void refresh()
  if (state === 'playing') timer = window.setInterval(refresh, 5000)
}, { immediate: true })
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <p v-if="error" class="history-error" role="alert">{{ error }}</p>
  <p v-if="!entries.length" class="history-note">打开书架里的书后，可以在这里查看阅读和听书记录。</p>
  <template v-else>
    <dl v-if="loaded" class="history-totals">
      <div><dt>听读合计</dt><dd>{{ duration(totals.reading + totals.listening) }}</dd></div>
      <div><dt>阅读</dt><dd>{{ duration(totals.reading) }}</dd></div>
      <div><dt>听书</dt><dd>{{ duration(totals.listening) }}</dd></div>
    </dl>
    <p class="history-note">仅统计本机时长。边听边看时只计入听书。</p>
    <ul class="history-books">
      <li v-for="{ book, title, lastRead, time } in entries" :key="book.id">
        <RouterLink :to="{ name: 'novel-reader', params: { bookId: book.id } }">
          <BookCover :title="title" :book-id="book.id" :cover-url="book.coverUrl" />
          <div class="history-copy">
            <h3>{{ title }}</h3>
            <p>{{ lastRead }} · {{ book.finished ? '已读完' : '在读' }}</p>
            <p class="history-chapter">{{ book.chapterTitle }}</p>
            <p v-if="time" class="history-times">阅读 {{ duration(time.reading) }} · 听书 {{ duration(time.listening) }}</p>
            <p v-else-if="loaded">暂无时长记录</p>
          </div>
        </RouterLink>
      </li>
    </ul>
  </template>
</template>

<style scoped src="./ReadingHistory.css"></style>
