<script setup lang="ts">
import { ref } from 'vue'
import { BookOpen, Plus } from '@lucide/vue'
import EmptyState from '../components/common/EmptyState.vue'
import AppDialog from '../components/common/AppDialog.vue'
import NovelShelf from '../components/novels/NovelShelf.vue'
import NovelImport from '../components/novels/NovelImport.vue'
import { useNovelShelf } from '../composables/useNovelShelf'
import { deleteNovel } from '../services/novelStorage'
import type { NovelBook } from '../types/novel'
import { useSpeechPlayer } from '../composables/useSpeechPlayer'

const { books, loading, error, refresh } = useNovelShelf()
const emptyDescription = 'standalone' in navigator && navigator.standalone
  ? '主屏幕应用不会自动带入 Safari 的书架和进度。请重新导入本地 TXT 或联网下载，再从目录找回原章节。'
  : '导入本地 TXT，或从公开 GitHub 仓库添加书籍。'
const importOpen = ref(false)
const importing = ref(false)
const removing = ref<NovelBook | null>(null)
const deleting = ref(false)
const deleteError = ref('')
const player = useSpeechPlayer()

function imported(id: string) {
  player.clearBook(id)
  void refresh()
}

function askRemove(book: NovelBook) {
  removing.value = book
  deleteError.value = ''
}

async function confirmRemove() {
  if (!removing.value || deleting.value) return
  deleting.value = true
  deleteError.value = ''
  try {
    await deleteNovel(removing.value.id)
    player.clearBook(removing.value.id)
    removing.value = null
    await refresh()
  } catch (cause) {
    deleteError.value = cause instanceof Error ? cause.message : '移除失败，请重试。'
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <header class="bookshelf-header"><div><p class="bookshelf-eyebrow">我的书架 · BOOKSHELF</p><h1>故事还在，<br />随时翻开下一页。</h1><p class="bookshelf-description">{{ books.length }} 本书 · 本地 TXT 与 GitHub 仓库都可以放进来。</p></div>
    <button type="button" class="button button-primary" @click="importOpen = true"><Plus :size="17" aria-hidden="true" />导入书籍</button>
  </header>
  <div class="bookshelf-heading"><h2>全部书籍 <span>{{ books.length }}</span></h2><span>按最近阅读排序</span></div>
  <div v-if="error" class="shelf-error" role="alert"><p>{{ error }}</p><button type="button" class="button button-secondary" @click="refresh">重试</button></div>
  <p v-else-if="loading" class="shelf-loading" role="status">正在读取书架…</p>
  <NovelShelf v-else-if="books.length" :books="books" @remove="askRemove" @import="importOpen = true" />
  <section v-else class="bookshelf-empty"><EmptyState :icon="BookOpen" title="你的书架，留给下一段故事" :description="emptyDescription"><button type="button" class="button button-primary" @click="importOpen = true">导入第一本书</button></EmptyState></section>

  <AppDialog :open="importOpen" title="导入书籍" :busy="importing" @close="importOpen = false">
    <NovelImport v-if="importOpen" @busy="importing = $event" @imported="imported" />
  </AppDialog>
  <AppDialog :open="removing !== null" title="移除书籍" :busy="deleting" @close="removing = null">
    <p class="remove-copy">将从当前浏览器移除《{{ removing?.title }}》、正文和阅读进度。原始 TXT 文件或 GitHub 仓库不会改变。</p>
    <p v-if="deleteError" class="remove-error" role="alert">{{ deleteError }}</p>
    <div class="remove-actions"><button type="button" class="button button-secondary" :disabled="deleting" @click="removing = null">取消</button><button type="button" class="button button-secondary remove-confirm" :disabled="deleting" @click="confirmRemove">{{ deleting ? '正在移除…' : '确认移除' }}</button></div>
  </AppDialog>
</template>

<style scoped src="./NovelsPage.css"></style>
