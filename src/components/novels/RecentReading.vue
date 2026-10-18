<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, BookOpen } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import BookCover from './BookCover.vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook } from '../../types/novel'

const props = defineProps<{
  books: NovelBook[]
  loading: boolean
  error: string
}>()

const emit = defineEmits<{ retry: [] }>()
const bookEntries = computed(() => props.books.map((book) => ({ book, info: getNovelDisplayInfo(book.title) })))
</script>

<template>
  <section class="recent-reading" aria-labelledby="recent-heading">
    <div class="recent-heading">
      <div><p>最近阅读</p><h2 id="recent-heading">继续上次的故事</h2></div>
      <RouterLink :to="{ name: 'novels' }">查看书架 <ArrowRight :size="15" aria-hidden="true" /></RouterLink>
    </div>
    <div v-if="loading" class="recent-message" role="status">
      <p>正在加载阅读记录…</p>
    </div>
    <div v-else-if="error" class="recent-message recent-error" role="status">
      <p>{{ error }}</p>
      <button class="button" type="button" @click="emit('retry')">重新加载</button>
    </div>
    <div v-else-if="!books.length" class="recent-message">
      <BookOpen :size="22" :stroke-width="1.5" aria-hidden="true" />
      <p>暂无阅读记录。从书架打开一本书后，可在这里继续阅读。</p>
    </div>
    <ul v-else class="recent-books">
      <li v-for="{ book, info } in bookEntries" :key="book.id">
        <RouterLink class="recent-book" :to="{ name: 'novel-reader', params: { bookId: book.id } }">
          <BookCover :title="info.title" :book-id="book.id" :cover-url="book.coverUrl" />
          <span class="recent-book-copy"><span class="recent-book-title">{{ info.title }}</span>
          <span v-if="info.author" class="recent-book-author">{{ info.author }} 著</span>
          <span class="recent-book-chapter">{{ book.chapterTitle }}</span>
          <span class="reading-progress" aria-hidden="true"><i :style="{ width: `${Math.round(book.chapterIndex / book.chapterCount * 100)}%` }" /></span>
          <span class="recent-book-progress">{{ book.chapterIndex + 1 }} / {{ book.chapterCount }} 章</span></span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./RecentReading.css"></style>
