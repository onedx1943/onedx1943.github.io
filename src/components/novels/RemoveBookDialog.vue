<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import { deleteNovel } from '../../services/novelStorage'
import type { NovelBook } from '../../types/novel'
import AppDialog from '../common/AppDialog.vue'
import BookCover from './BookCover.vue'

const props = defineProps<{ book: NovelBook | null }>()
const emit = defineEmits<{ close: []; removed: [id: string] }>()
const info = computed(() => props.book && getNovelDisplayInfo(props.book.title))
const descriptionId = useId()
const player = useSpeechPlayer()
const busy = ref(false)
const error = ref('')
watch(() => props.book, () => { error.value = '' })

async function remove() {
  if (!props.book || busy.value) return
  const { id } = props.book
  busy.value = true
  error.value = ''
  try {
    await deleteNovel(id)
    player.clearBook(id)
    emit('removed', id)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '移除失败，请重试。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppDialog class="remove-dialog" :open="!!book" :title="`移除《${info?.title}》？`" hide-header
    :aria-describedby="descriptionId" :busy="busy" @close="emit('close')">
    <div v-if="book && info" class="remove-summary">
      <BookCover :book-id="book.id" :title="info.title" :author="info.author" :cover-url="book.coverUrl" />
      <div>
        <h2>{{ info.title }}</h2>
        <p v-if="info.author">{{ info.author }} 著</p>
      </div>
    </div>
    <p :id="descriptionId" class="remove-description">移除后将删除本机的正文、阅读进度、书签和听读记录，保留原文件。</p>
    <p v-if="error" class="remove-error" role="alert">{{ error }}</p>
    <div class="remove-actions">
      <button type="button" class="button" autofocus :disabled="busy" @click="emit('close')">取消</button>
      <button type="button" class="button remove-confirm" :disabled="busy" @click="remove">{{ busy ? '正在移除…' : '移除' }}</button>
    </div>
  </AppDialog>
</template>

<style scoped src="./RemoveBookDialog.css"></style>
