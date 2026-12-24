<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowDownToLine, ArrowUpToLine, BookOpen } from '@lucide/vue'
import type { NovelChapter } from '../../types/novel'

const props = defineProps<{
  chapters: NovelChapter[]
  currentIndex: number
  compact?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{ select: [index: number] }>()
const catalog = ref<HTMLElement | null>(null)
const chapterList = ref<HTMLElement | null>(null)
const shortcuts = {
  current: { label: '去当前', icon: BookOpen },
  top: { label: '去顶部', icon: ArrowUpToLine },
  bottom: { label: '去底部', icon: ArrowDownToLine },
}
const shortcut = ref<keyof typeof shortcuts>()

function updateShortcut() {
  const list = chapterList.value
  if (!list || !shortcut.value) return
  const end = list.scrollHeight - list.clientHeight
  if (list.scrollTop <= 1) shortcut.value = 'current'
  else if (end - list.scrollTop <= 1) shortcut.value = 'top'
  else shortcut.value = 'bottom'
}

function jumpInList() {
  const list = chapterList.value
  if (!list) return
  if (shortcut.value === 'current') return void scrollToCurrent()
  list.scrollTop = shortcut.value === 'top' ? 0 : list.scrollHeight
  updateShortcut()
}

async function scrollToCurrent() {
  await nextTick()
  const list = chapterList.value
  const current = list?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!list || !current) return

  if (props.compact && catalog.value) {
    // 按未扣除快捷按钮的完整空间判断是否溢出，等按钮占位后再居中。
    const available = catalog.value.getBoundingClientRect().bottom - list.getBoundingClientRect().top
    if (list.scrollHeight <= Math.round(available)) {
      shortcut.value = undefined
      return
    }
    if (!shortcut.value) {
      shortcut.value = 'current'
      await nextTick()
    }
  }

  const listBounds = list.getBoundingClientRect()
  const currentBounds = current.getBoundingClientRect()
  if (props.compact) {
    list.scrollTop += currentBounds.top - listBounds.top + (currentBounds.height - listBounds.height) / 2
    updateShortcut()
  } else if (currentBounds.top < listBounds.top) {
    list.scrollTop -= listBounds.top - currentBounds.top
  } else if (currentBounds.bottom > listBounds.bottom) {
    list.scrollTop += currentBounds.bottom - listBounds.bottom
  }
}

watch(() => props.currentIndex, scrollToCurrent)
let resize: ResizeObserver | undefined
onMounted(() => {
  if (!props.compact || !catalog.value) return void scrollToCurrent()
  resize = new ResizeObserver(scrollToCurrent)
  resize.observe(catalog.value)
})
onBeforeUnmount(() => resize?.disconnect())
defineExpose({ scrollToCurrent })
</script>

<template>
  <div ref="catalog" class="novel-catalog" :class="{ 'is-compact': compact }">
    <p class="catalog-count">共 {{ chapters.length }} 章</p>
    <nav ref="chapterList" class="catalog-chapters" aria-label="章节列表" @scroll.passive="updateShortcut">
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
    <button v-if="shortcut" class="catalog-shortcut" type="button" @click="jumpInList">
      <span><component :is="shortcuts[shortcut].icon" :size="16" aria-hidden="true" />{{ shortcuts[shortcut].label }}</span>
    </button>
  </div>
</template>

<style scoped src="./NovelCatalog.css"></style>
