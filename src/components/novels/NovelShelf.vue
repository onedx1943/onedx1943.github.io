<script setup lang="ts">
import { computed } from 'vue'
import { Plus, Trash2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import BookCover from './BookCover.vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook } from '../../types/novel'

const props = defineProps<{ books: NovelBook[] }>()
const bookEntries = computed(() => props.books.map((book) => ({ book, info: getNovelDisplayInfo(book.title) })))
defineEmits<{ remove: [book: NovelBook]; import: [] }>()
</script>

<template>
  <div class="novel-grid">
    <article v-for="{ book, info } in bookEntries" :key="book.id" class="novel-card">
      <RouterLink :to="{ name: 'novel-reader', params: { bookId: book.id } }" class="novel-open" :aria-label="`阅读 ${info.title}`">
        <BookCover :title="info.title" :book-id="book.id" :cover-url="book.coverUrl" />
        <h2 :title="book.fileName">{{ info.title }}</h2>
        <p v-if="info.author" class="novel-author">{{ info.author }} 著</p>
      </RouterLink>
      <p class="novel-progress"><span>{{ book.source.kind === 'local' ? '本地 TXT' : 'GitHub' }}</span><span aria-hidden="true">·</span><span>{{ book.lastReadAt === null ? `尚未开始 · ${book.chapterCount} 章` : `读至第 ${book.chapterIndex + 1} / ${book.chapterCount} 章` }}</span></p>
      <div class="novel-card-bottom"><span v-if="book.lastReadAt !== null" :title="book.chapterTitle">{{ book.chapterTitle }}</span><button class="novel-remove" type="button" :aria-label="`移除 ${info.title}`" @click="$emit('remove', book)"><Trash2 :size="16" aria-hidden="true" /></button></div>
    </article>
    <button type="button" class="novel-add" @click="$emit('import')"><span><Plus :size="22" aria-hidden="true" /></span><strong>导入书籍</strong><small>本地 TXT / GitHub</small></button>
  </div>
</template>

<style scoped src="./NovelShelf.css"></style>
