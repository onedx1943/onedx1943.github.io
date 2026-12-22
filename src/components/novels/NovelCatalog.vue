<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import type { NovelChapter } from '../../types/novel'

const props = defineProps<{
  chapters: NovelChapter[]
  currentIndex: number
  disabled?: boolean
}>()

const emit = defineEmits<{ select: [index: number] }>()
const chapterList = ref<HTMLElement | null>(null)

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
onMounted(scrollToCurrent)
defineExpose({ scrollToCurrent })
</script>

<template>
  <div class="novel-catalog">
    <p class="catalog-count">共 {{ chapters.length }} 章</p>
    <nav ref="chapterList" class="catalog-chapters" aria-label="章节列表">
      <button
        v-for="(chapter, index) in chapters"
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
    </nav>
  </div>
</template>

<style scoped src="./NovelCatalog.css"></style>
