<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { Check, ListChecks, Plus } from '@lucide/vue'
import OfflineStatus from '../components/common/OfflineStatus.vue'
import NovelShelf from '../components/novels/NovelShelf.vue'
import ShelfReadingStats from '../components/novels/ShelfReadingStats.vue'
import ShelfImport from '../components/novels/ShelfImport.vue'
import RemoveBookDialog from '../components/novels/RemoveBookDialog.vue'
import { useNovelShelf } from '../composables/useNovelShelf'
import type { NovelBook, ShelfBook } from '../types/novel'

const { books, loading, error, refresh } = useNovelShelf()
const importer = ref<InstanceType<typeof ShelfImport>>()
const headerImport = ref<HTMLButtonElement>()
const emptyImport = ref<HTMLButtonElement>()
const managing = ref(false)
const removing = ref<ShelfBook | null>(null)
const standalone = 'standalone' in navigator && navigator.standalone

function toggleManaging(event: MouseEvent) {
  // 吸顶后只把焦点留在操作按钮，避免浏览器滚向它在文档中的原始位置。
  const button = event.currentTarget as HTMLButtonElement
  button.focus({ preventScroll: true })
  managing.value = !managing.value
}

function imported(book: NovelBook) {
  managing.value = false
  books.value.unshift({ ...book, contentSaved: true })
}

async function removed() {
  removing.value = null
  // 原生弹窗先回焦原书卡，在列表开始退场动画前把焦点交给相邻书籍。
  await nextTick()
  const card = document.activeElement?.closest('.novel-card')
  if (card) {
    const neighbor = card.nextElementSibling ?? card.previousElementSibling
    const target = neighbor?.querySelector<HTMLElement>('.novel-open:not([inert])') ?? headerImport.value
    target?.focus({ preventScroll: true })
  }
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
      <button v-if="books.length" type="button" class="glass-action" :aria-pressed="managing" @mousedown.left.prevent @click="toggleManaging">
        <component :is="managing ? Check : ListChecks" :size="17" aria-hidden="true" />{{ managing ? '完成' : '管理' }}
      </button>
      <button ref="headerImport" type="button" class="shelf-import glass-action" aria-label="导入书籍" aria-haspopup="dialog"
        :aria-expanded="!!headerImport && importer?.trigger === headerImport" @click="importer?.open($event)">
        <Plus :size="17" aria-hidden="true" />导入
      </button>
    </header>
    <NovelShelf v-if="books.length" :books="books" :managing="managing" @remove="removing = $event" />
    <section v-else class="shelf-empty">
      <button ref="emptyImport" class="button button-primary" type="button" aria-haspopup="dialog"
        :aria-expanded="!!emptyImport && importer?.trigger === emptyImport" @click="importer?.open($event)">
        <Plus :size="18" aria-hidden="true" />导入书籍
      </button>
      <p>{{ standalone ? '主屏幕应用不共享 Safari 书架，请重新导入或下载。' : '本地 TXT 或 GitHub 仓库' }}</p>
    </section>
  </template>
  <OfflineStatus />
  <ShelfImport ref="importer" :fallback="headerImport" @imported="imported" />
  <RemoveBookDialog :book="removing" @close="removing = null" @removed="removed" />
</template>

<style scoped src="./NovelsPage.css"></style>
