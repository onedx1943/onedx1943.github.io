<script setup lang="ts">
import { computed } from 'vue'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import BookLink from './BookLink.vue'
import { duration } from '../../composables/useReadingTimes'
import type { ReadingTime } from '../../services/readingActivity'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook } from '../../types/novel'
import BookCover from './BookCover.vue'

const props = defineProps<{
  books: NovelBook[]
  timeFor: (book: NovelBook) => ReadingTime | undefined
  loaded: boolean
  error: string
}>()
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
const entries = computed(() => props.books.flatMap(book => {
  if (book.lastReadAt === null) return []
  return [{
    book, ...getNovelDisplayInfo(book.title), lastRead: date.format(book.lastReadAt),
    time: props.timeFor(book),
  }]
}))
const totals = computed(() => entries.value.reduce((sum, { time }) => ({
  reading: sum.reading + (time?.reading ?? 0),
  listening: sum.listening + (time?.listening ?? 0),
}), { reading: 0, listening: 0 }))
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
      <li v-for="{ book, title, author, lastRead, time } in entries" :key="book.id">
        <BookLink :book-id="book.id">
          <BookCover :title="title" :author="author" :book-id="book.id" :cover-url="book.coverUrl" />
          <div class="history-copy">
            <h3>{{ title }}</h3>
            <p class="history-state">
              <span>{{ lastRead }} · {{ book.finished ? '已读完' : '在读' }}</span>
              <strong v-if="!book.finished && book.progress !== undefined">
                <AppAnimatedNumber :value="book.progress" :precision="Number.isInteger(book.progress) ? 0 : 1" />%
              </strong>
            </p>
            <p v-if="time" class="history-times">阅读 {{ duration(time.reading) }} · 听书 {{ duration(time.listening) }}</p>
            <p v-else-if="loaded">暂无时长记录</p>
          </div>
        </BookLink>
      </li>
    </ul>
  </template>
</template>

<style scoped src="./ReadingHistory.css"></style>
