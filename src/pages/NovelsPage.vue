<script setup lang="ts">
import { ref } from 'vue'
import { Check, ListChecks, Plus } from '@lucide/vue'
import AppDialog from '../components/common/AppDialog.vue'
import OfflineStatus from '../components/common/OfflineStatus.vue'
import NovelShelf from '../components/novels/NovelShelf.vue'
import ShelfReadingStats from '../components/novels/ShelfReadingStats.vue'
import NovelImport from '../components/novels/NovelImport.vue'
import RemoveBookDialog from '../components/novels/RemoveBookDialog.vue'
import { useNovelShelf } from '../composables/useNovelShelf'
import { useSpeechPlayer } from '../composables/useSpeechPlayer'
import type { ShelfBook } from '../types/novel'

const { books, loading, error, refresh } = useNovelShelf()
const player = useSpeechPlayer()
const importOpen = ref(false)
const importing = ref(false)
const managing = ref(false)
const removing = ref<ShelfBook | null>(null)
const standalone = 'standalone' in navigator && navigator.standalone

function imported(id: string) {
  player.clearBook(id)
  managing.value = false
  void refresh()
}

async function removed() {
  removing.value = null
  await refresh()
  if (!books.value.length) managing.value = false
}
</script>

<template>
  <p v-if="error" class="shelf-error" role="alert">{{ error }} <button class="button" type="button" @click="refresh">重试</button></p>
  <p v-else-if="loading && !books.length" class="shelf-loading" role="status">正在读取书架…</p>
  <template v-else>
    <ShelfReadingStats :books="books" />
    <header class="shelf-heading">
      <h1>我的书架</h1>
      <button v-if="books.length" type="button" :aria-pressed="managing" @click="managing = !managing">
        <component :is="managing ? Check : ListChecks" :size="17" aria-hidden="true" />{{ managing ? '完成' : '管理' }}
      </button>
      <button type="button" class="shelf-import" aria-label="导入书籍" aria-haspopup="dialog" @click="importOpen = true">
        <Plus :size="17" aria-hidden="true" />导入
      </button>
    </header>
    <NovelShelf v-if="books.length" :books="books" :managing="managing" @remove="removing = $event" />
    <section v-else class="shelf-empty">
      <button class="button button-primary" type="button" @click="importOpen = true">
        <Plus :size="18" aria-hidden="true" />导入书籍
      </button>
      <p>{{ standalone ? '主屏幕应用不共享 Safari 书架，请重新导入或下载。' : '本地 TXT 或 GitHub 仓库' }}</p>
    </section>
  </template>
  <OfflineStatus />
  <AppDialog :open="importOpen" title="导入书籍" :busy="importing" @close="importOpen = false">
    <NovelImport v-if="importOpen" @busy="importing = $event" @imported="imported" />
  </AppDialog>
  <RemoveBookDialog :book="removing" @close="removing = null" @removed="removed" />
</template>

<style scoped src="./NovelsPage.css"></style>
