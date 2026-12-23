<script setup lang="ts">
import { computed, ref } from 'vue'
import { Trash2 } from '@lucide/vue'
import AppActionMenu from '../common/AppActionMenu.vue'
import BookCover from './BookCover.vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import type { NovelBook } from '../../types/novel'

const props = defineProps<{ book: NovelBook }>()
const emit = defineEmits<{ remove: [] }>()
const info = computed(() => getNovelDisplayInfo(props.book.title))
const menu = ref<HTMLElement | null>(null)

function requestRemoval() {
  // 弹出确认前先把焦点交给常驻按钮，取消后能回到原来的阅读工具栏。
  menu.value?.querySelector<HTMLButtonElement>('button[popovertarget]')?.focus({ preventScroll: true })
  emit('remove')
}
</script>

<template>
  <div ref="menu" class="reader-book-menu">
    <AppActionMenu label="书籍菜单">
      <div class="reader-book-summary">
        <BookCover :title="info.title" :author="info.author" :book-id="book.id" :cover-url="book.coverUrl" />
        <div><strong>{{ info.title }}</strong><span v-if="info.author">{{ info.author }}</span></div>
      </div>
      <button class="reader-remove-book" type="button" @click="requestRemoval">
        移除书籍<Trash2 :size="18" aria-hidden="true" />
      </button>
    </AppActionMenu>
  </div>
</template>

<style scoped src="./ReaderBookMenu.css"></style>
