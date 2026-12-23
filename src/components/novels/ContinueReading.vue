<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight } from '@lucide/vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { ShelfBook } from '../../types/novel'
import BookCover from './BookCover.vue'
import BookLink from './BookLink.vue'

const props = defineProps<{ book: ShelfBook; progress?: number }>()
const emit = defineEmits<{ remove: [book: ShelfBook] }>()
const info = computed(() => getNovelDisplayInfo(props.book.title))
</script>

<template>
  <section class="continue-reading" aria-label="正在阅读" data-book-source>
    <BookLink class="current-cover" :book-id="book.id" :aria-label="`阅读《${info.title}》`" removable @hold="emit('remove', book)">
      <BookCover :book-id="book.id" :title="info.title" :author="info.author" :cover-url="book.coverUrl" />
    </BookLink>
    <div class="current-copy">
      <h2 :title="info.title">{{ info.title }}</h2>
      <p v-if="info.author" class="author">{{ info.author }} 著</p>
      <div v-if="progress !== undefined" class="current-progress">
        <span>{{ progress }}%</span>
        <span aria-hidden="true" class="reading-progress"><i :style="{ width: progress + '%' }"></i></span>
      </div>
      <BookLink :book-id="book.id" class="button button-primary">
        {{ book.contentSaved ? '继续阅读' : '恢复正文' }}<ArrowRight :size="17" aria-hidden="true" />
      </BookLink>
    </div>
  </section>
</template>

<style scoped src="./ContinueReading.css"></style>
