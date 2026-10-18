<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'
import AppInput from '../common/AppInput.vue'
import type { NovelChapter } from '../../types/novel'

const props = defineProps<{
  chapters: NovelChapter[]
  currentIndex: number
  disabled?: boolean
}>()

const emit = defineEmits<{ select: [index: number] }>()
const searchId = useId()
const search = ref('')
const chapterList = ref<HTMLElement | null>(null)
const filteredChapters = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return props.chapters
    .map((chapter, index) => ({ chapter, index }))
    .filter(({ chapter, index }) => !query || `${index + 1} ${chapter.title}`.toLocaleLowerCase().includes(query))
})

async function scrollToCurrent() {
  await nextTick()
  const list = chapterList.value
  const current = list?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!list || !current) return

  const listBounds = list.getBoundingClientRect()
  const currentBounds = current.getBoundingClientRect()
  if (currentBounds.top < listBounds.top) {
    list.scrollTop -= listBounds.top - currentBounds.top
  } else if (currentBounds.bottom > listBounds.bottom) {
    list.scrollTop += currentBounds.bottom - listBounds.bottom
  }
}

watch(() => props.currentIndex, scrollToCurrent)
watch(search, scrollToCurrent)
onMounted(scrollToCurrent)
defineExpose({ scrollToCurrent })
</script>

<template>
  <div class="novel-catalog">
    <div class="catalog-search">
      <label class="catalog-search-label" :for="searchId">搜索章节序号或标题</label>
      <AppInput
        :id="searchId"
        v-model="search"
        type="search"
        placeholder="搜索序号或标题"
        autocomplete="off"
      />
    </div>
    <p class="catalog-count" aria-live="polite">
      {{ search.trim() ? `找到 ${filteredChapters.length} 章` : `共 ${chapters.length} 章` }}
    </p>
    <nav ref="chapterList" class="catalog-chapters" aria-label="章节列表">
      <button
        v-for="{ chapter, index } in filteredChapters"
        :key="index"
        class="catalog-chapter"
        :class="{ 'catalog-chapter-current': index === currentIndex }"
        :aria-current="index === currentIndex ? 'true' : undefined"
        :disabled="disabled"
        type="button"
        @click="emit('select', index)"
      >
        <span class="catalog-chapter-number">{{ index + 1 }}</span>
        <span class="catalog-chapter-title">{{ chapter.title }}</span>
        <span v-if="index === currentIndex" class="catalog-current-label">当前</span>
      </button>
      <p v-if="!filteredChapters.length" class="catalog-empty">没有找到匹配的章节。</p>
    </nav>
  </div>
</template>

<style scoped src="./NovelCatalog.css"></style>
