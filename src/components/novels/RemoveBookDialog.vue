<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import { deleteNovel } from '../../services/novelStorage'
import type { NovelBook } from '../../types/novel'
import AppDialog from '../common/AppDialog.vue'

const props = defineProps<{ book: NovelBook | null }>()
const emit = defineEmits<{ close: []; removed: [id: string] }>()
const title = computed(() => props.book ? getNovelDisplayInfo(props.book.title).title : '')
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
  <AppDialog :open="!!book" :title="`移除《${title}》？`" :busy="busy" @close="emit('close')">
    <p>本机的正文、阅读进度、书签和听读记录将被删除。原始文件会保留。</p>
    <p v-if="error" class="remove-error" role="alert">{{ error }}</p>
    <div class="remove-actions">
      <button type="button" class="button" :disabled="busy" @click="emit('close')">取消</button>
      <button type="button" class="button remove-confirm" :disabled="busy" @click="remove">{{ busy ? '正在移除…' : '移除' }}</button>
    </div>
  </AppDialog>
</template>

<style scoped src="./RemoveBookDialog.css"></style>
