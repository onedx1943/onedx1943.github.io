<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { BookmarkCheck, BookmarkPlus, Trash2 } from '@lucide/vue'
import type { NovelBook, NovelChapter } from '../../types/novel'
import { bookmarkAt, matchesBookmark, novelBookmarks, type NovelBookmark } from '../../services/novelBookmarks'

const props = defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  index: number
  offset: number
  disabled?: boolean
}>()
const emit = defineEmits<{ jump: [index: number, offset: number] }>()
const marks = shallowRef<NovelBookmark[]>([])
const entries = computed(() => marks.value.map(mark => ({ mark, valid: matchesBookmark(mark, props.chapters) })))
const saved = computed(() => entries.value.some(({ mark, valid }) => valid && mark.index === props.index && mark.offset === props.offset))
const busy = ref(false)
const error = ref('')

async function update(action?: 'add' | 'remove', mark?: NovelBookmark) {
  busy.value = true
  error.value = ''
  try {
    marks.value = await novelBookmarks(props.book, action && mark ? { action, mark } : undefined)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '无法更新书签，请重试。'
  } finally {
    busy.value = false
  }
}
onMounted(() => update())
</script>

<template>
  <div class="bookmark-tools">
    <span role="status">{{ busy ? '正在更新…' : `共 ${marks.length} 个书签` }}</span>
    <button type="button" :disabled="busy || disabled || saved" @click="update('add', bookmarkAt(chapters, index, offset))">
      <BookmarkCheck v-if="saved" :size="17" aria-hidden="true" /><BookmarkPlus v-else :size="17" aria-hidden="true" />
      {{ saved ? '已添加书签' : '添加当前位置' }}
    </button>
  </div>
  <p v-if="error" class="bookmark-error" role="alert">{{ error }}</p>
  <nav class="bookmark-list" aria-label="书签列表">
    <div v-for="{ mark, valid } in entries" :key="`${mark.index}-${mark.offset}`" class="bookmark-item">
      <button type="button" class="bookmark-link" :disabled="disabled || !valid" @click="emit('jump', mark.index, mark.offset)">
        <span>{{ mark.title }}</span>
        <span v-if="mark.excerpt.trim()" class="bookmark-excerpt">{{ mark.excerpt }}</span>
        <small v-if="!valid">正文已变更，无法定位此书签</small>
      </button>
      <button type="button" class="bookmark-remove" :aria-label="`删除书签 ${mark.title}`" title="删除书签"
        :disabled="busy || disabled" @click="update('remove', mark)">
        <Trash2 :size="16" aria-hidden="true" />
      </button>
    </div>
    <p v-if="!busy && !error && !marks.length" class="bookmark-empty">添加书签后，可以从这里回到原文。</p>
  </nav>
</template>

<style scoped src="./ReaderBookmarks.css"></style>
