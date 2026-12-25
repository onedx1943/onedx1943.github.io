<script setup lang="ts">
import { computed } from 'vue'
import { Minus } from '@lucide/vue'
import BookLink from './BookLink.vue'
import BookCover from './BookCover.vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { ShelfBook } from '../../types/novel'

const props = defineProps<{ books: ShelfBook[]; managing: boolean }>()
const emit = defineEmits<{ remove: [book: ShelfBook] }>()
const entries = computed(() => props.books.map(book => ({
  book,
  ...getNovelDisplayInfo(book.title),
  status: book.finished ? '已读完' : book.lastReadAt === null ? '未读' : '在读',
})))

function requestRemoval(book: ShelfBook, trigger: EventTarget | null) {
  // 触屏长按时浏览器还没有聚焦书籍，让原生弹窗取消后回到这本书。
  if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
  emit('remove', book)
}
</script>

<template>
  <TransitionGroup tag="div" name="shelf" class="novel-grid">
    <article v-for="{ book, title, author, status } in entries" :key="book.id" class="novel-card">
      <BookLink v-if="!managing" :book-id="book.id" removable class="novel-open"
        :aria-label="`阅读《${title}》，${status}`" @hold="requestRemoval(book, $event)">
        <BookCover :title="title" :author="author" :book-id="book.id" :cover-url="book.coverUrl" />
        <span v-if="book.finished" class="shelf-mark seal" aria-hidden="true">阅毕</span>
        <span v-else-if="book.lastReadAt === null" class="shelf-mark unread" aria-hidden="true"></span>
        <h2 :title="title">{{ title }}</h2>
      </BookLink>
      <button v-else type="button" class="novel-open remove-book" :aria-label="`移除《${title}》`" @click="requestRemoval(book, $event.currentTarget)">
        <BookCover :title="title" :author="author" :book-id="book.id" :cover-url="book.coverUrl" />
        <span class="shelf-mark remove-icon"><Minus :size="16" aria-hidden="true" /></span>
        <span class="manage-title">{{ title }}</span>
      </button>
      <small v-if="!book.contentSaved">{{ book.source.kind === 'github' ? '需联网下载' : '需重新导入' }}</small>
    </article>
  </TransitionGroup>
</template>

<style scoped src="./NovelShelf.css"></style>
