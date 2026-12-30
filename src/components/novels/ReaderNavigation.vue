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

defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  index: number
  offset: number
  compact?: boolean
}>()
const emit = defineEmits<{ jump: [index: number, offset: number, end?: number] }>()
const active = ref(0)
const backwards = ref(false)
function selectTab(index: number) {
  if (index === active.value) return
  backwards.value = index < active.value
  active.value = index
}
const catalog = ref<InstanceType<typeof NovelCatalog> | null>(null)
defineExpose({ scrollToCurrent: () => catalog.value?.scrollToCurrent() })
</script>

<template>
  <div class="reader-navigation" :class="{ backwards }">
    <AppSegments class="navigation-tabs" label="书内导航" :count="tabs.length" :index="active">
      <button v-for="(tab, i) in tabs" :key="tab.id" type="button" :aria-pressed="active === i" @click="selectTab(i)">
        <component :is="tab.icon" :size="16" aria-hidden="true" />{{ tab.label }}
      </button>
    </AppSegments>
    <Transition name="navigation-tab" @before-leave="el => el.setAttribute('inert', '')">
      <div :key="active" class="navigation-content">
        <NovelCatalog v-if="tabs[active].id === 'catalog'" ref="catalog" :chapters="chapters" :current-index="index"
          :compact="compact" @select="emit('jump', $event, -1)" />
        <ReaderBookmarks v-else-if="tabs[active].id === 'bookmarks'" :book="book" :chapters="chapters" :index="index" :offset="offset"
          @jump="(chapter, start) => emit('jump', chapter, start)" />
        <ReaderSearch v-else :chapters="chapters" @jump="(chapter, start, end) => emit('jump', chapter, start, end)" />
      </div>
    </Transition>
  </div>
</template>

<style scoped src="./ReaderNavigation.css"></style>
