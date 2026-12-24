<script setup lang="ts">
import { ref } from 'vue'
import { Bookmark, List, Search } from '@lucide/vue'
import type { NovelBook, NovelChapter } from '../../types/novel'
import AppSegments from '../common/AppSegments.vue'
import NovelCatalog from './NovelCatalog.vue'
import ReaderBookmarks from './ReaderBookmarks.vue'
import ReaderSearch from './ReaderSearch.vue'

const tabs = [
  { id: 'catalog', label: '目录', icon: List },
  { id: 'bookmarks', label: '书签', icon: Bookmark },
  { id: 'search', label: '全文搜索', icon: Search },
] as const

const props = defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  index: number
  offset: number
  compact?: boolean
  disabled?: boolean
  initialTab?: 'catalog' | 'bookmarks' | 'search'
}>()
const emit = defineEmits<{ jump: [index: number, offset: number, end?: number] }>()
const active = ref(props.initialTab ?? 'catalog')
const catalog = ref<InstanceType<typeof NovelCatalog> | null>(null)
defineExpose({ scrollToCurrent: () => catalog.value?.scrollToCurrent() })
</script>

<template>
  <div class="reader-navigation">
    <AppSegments class="navigation-tabs" label="书内导航" :count="tabs.length" :index="tabs.findIndex(tab => tab.id === active)">
      <button v-for="tab in tabs" :key="tab.id" type="button" :aria-pressed="active === tab.id" @click="active = tab.id">
        <component :is="tab.icon" :size="16" aria-hidden="true" />{{ tab.label }}
      </button>
    </AppSegments>
    <NovelCatalog v-if="active === 'catalog'" ref="catalog" :chapters="chapters" :current-index="index"
      :compact="compact" :disabled="disabled" @select="emit('jump', $event, -1)" />
    <ReaderBookmarks v-else-if="active === 'bookmarks'" :book="book" :chapters="chapters" :index="index" :offset="offset"
      :disabled="disabled" @jump="(chapter, start) => emit('jump', chapter, start)" />
    <ReaderSearch v-else :chapters="chapters" :disabled="disabled" @jump="(chapter, start, end) => emit('jump', chapter, start, end)" />
  </div>
</template>

<style scoped src="./ReaderNavigation.css"></style>
