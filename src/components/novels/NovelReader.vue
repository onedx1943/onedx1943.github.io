<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'
import { ArrowLeft, ChevronLeft, ChevronRight, Minimize, X } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import type { NovelBook, NovelChapter } from '../../types/novel'
import NovelCatalog from './NovelCatalog.vue'
import NovelReaderToolbar from './NovelReaderToolbar.vue'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { useReadingMode } from '../../composables/useReadingMode'
import { usePlayerPanel } from '../../composables/usePlayerPanel'

const props = defineProps<{
  book: NovelBook
  chapters: NovelChapter[]
  saving: boolean
  saveError: string
}>()

const emit = defineEmits<{
  selectChapter: [index: number]
  retrySave: []
}>()

const currentChapter = computed(() => props.chapters[props.book.chapterIndex])
const bookInfo = computed(() => getNovelDisplayInfo(props.book.title))
const progress = computed(() => props.chapters.length ? Math.round((props.book.chapterIndex / props.chapters.length) * 100) : 0)
const { settings, initialize } = useReadingSettings()
const { immersive, toggle: toggleImmersive, exit: exitImmersive } = useReadingMode()
const { activePanel, togglePanel } = usePlayerPanel()
initialize()
const readerStyle = computed(() => ({
  '--reader-font': settings.value.font_family === 'Noto Serif SC' ? 'var(--font-reading)' : `${settings.value.font_family}, sans-serif`,
  '--reader-size': settings.value.font_size,
  '--reader-background': settings.value.bg_color,
  '--reader-color': settings.value.color,
}))
const chapterHeading = ref<HTMLElement | null>(null)
const catalogDialog = ref<HTMLDialogElement | null>(null)
const mobileCatalog = ref<InstanceType<typeof NovelCatalog> | null>(null)
const mobileCatalogOpen = ref(false)

async function openCatalog() {
  if (mobileCatalogOpen.value) { closeCatalog(); return }
  mobileCatalogOpen.value = true
  await nextTick()
  if (!mobileCatalogOpen.value || immersive.value) return
  catalogDialog.value?.show()
  await mobileCatalog.value?.scrollToCurrent()
}

function closeCatalog() {
  catalogDialog.value?.close()
  mobileCatalogOpen.value = false
}

watch(immersive, value => { if (value) closeCatalog() })
watch(() => props.book.id, closeCatalog)
onBeforeUnmount(closeCatalog)

function selectChapter(index: number) {
  if (props.saving || index < 0 || index >= props.chapters.length) return
  closeCatalog()
  if (index === props.book.chapterIndex) return
  emit('selectChapter', index)
}

watch(() => props.book.chapterIndex, async () => {
  await nextTick()
  chapterHeading.value?.scrollIntoView({ block: 'start' })
})

function onReadingKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileCatalogOpen.value && !event.defaultPrevented) {
    if (document.querySelector('dialog:modal, [popover]:popover-open, [data-app-select-content]')) return
    event.preventDefault()
    closeCatalog()
    return
  }
  if (!immersive.value || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || activePanel.value) return
  if (document.querySelector('dialog[open], [popover]:popover-open, [data-app-select-content]')) return
  const target = event.target
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="combobox"]')) return
  if (event.key === 'Escape') { event.preventDefault(); exitImmersive() }
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    selectChapter(props.book.chapterIndex + (event.key === 'ArrowLeft' ? -1 : 1))
  }
}
onMounted(() => document.addEventListener('keydown', onReadingKey))
onUnmounted(() => document.removeEventListener('keydown', onReadingKey))
</script>

<template>
  <div class="novel-reader" :class="{ 'is-immersive': immersive, 'is-dark': settings.bg_color === '#181a1b', 'is-paper': settings.bg_color === '#fbf8f0' }" :style="readerStyle">
    <header class="reader-heading">
      <RouterLink class="reader-back" :to="{ name: 'novels' }" aria-label="返回书架"><ArrowLeft :size="18" aria-hidden="true" /><span>我的书架</span></RouterLink>
      <div class="reader-book-title">
        <h1>{{ bookInfo.title }}</h1>
        <p v-if="bookInfo.author" class="reader-author">{{ bookInfo.author }} 著</p>
      </div>
      <div class="reader-top-progress" :aria-label="`章节进度 ${progress}%`">
        <span><i :style="{ width: `${progress}%` }" /></span><small>{{ progress }}%</small>
      </div>
    </header>
    <div v-show="!immersive" class="reader-tools">
      <NovelReaderToolbar
        :chapter-index="book.chapterIndex" :chapter-count="chapters.length" :saving="saving"
        :immersive="immersive" :catalog-open="mobileCatalogOpen" :settings-open="activePanel === 'reading-settings'"
        @catalog="openCatalog" @settings="togglePanel('reading-settings')"
        @toggle-immersive="toggleImmersive" @select-chapter="selectChapter"
      ><template #listening><slot name="listening" /></template></NovelReaderToolbar>
    </div>

    <button v-if="immersive" class="reader-focus-exit" type="button" @click="exitImmersive"><Minimize :size="16" aria-hidden="true" />退出专注<span>Esc</span></button>

    <div class="reader-layout">
      <article class="reader-paper" aria-labelledby="reader-chapter-heading">
        <div class="reader-prose">
          <div class="reader-chapter-label">第 {{ book.chapterIndex + 1 }} / {{ chapters.length }} 章</div>
          <h2 id="reader-chapter-heading" ref="chapterHeading">{{ currentChapter?.title }}</h2>
          <div class="reader-body">{{ currentChapter?.content }}</div>
          <nav class="reader-chapter-actions" aria-label="切换章节">
            <button
              class="button"
              type="button"
              :disabled="saving || book.chapterIndex <= 0"
              @click="selectChapter(book.chapterIndex - 1)"
            >
              <ChevronLeft :size="17" aria-hidden="true" />上一章
            </button>
            <span>{{ book.chapterIndex + 1 }} / {{ chapters.length }}</span>
            <button
              class="button"
              type="button"
              :disabled="saving || book.chapterIndex >= chapters.length - 1"
              @click="selectChapter(book.chapterIndex + 1)"
            >
              下一章<ChevronRight :size="17" aria-hidden="true" />
            </button>
          </nav>
          <div class="reader-save-status" :class="{ 'reader-save-error': saveError }" role="status" aria-live="polite">
            <i v-if="!saving && !saveError" aria-hidden="true" />
            <p>{{ saveError || (saving ? '正在保存阅读进度…' : '阅读进度已保存') }}</p>
            <button v-if="saveError" class="button" type="button" :disabled="saving" @click="emit('retrySave')">重新保存</button>
          </div>
        </div>
      </article>
    </div>

    <dialog
      ref="catalogDialog"
      id="reader-catalog"
      class="reader-catalog-dialog"
      aria-modal="false"
      aria-labelledby="reader-mobile-catalog-heading"
      @close="mobileCatalogOpen = false"
    >
      <div class="reader-dialog-heading">
        <div><p>CONTENTS</p><h2 id="reader-mobile-catalog-heading">章节目录</h2></div>
        <button class="button reader-dialog-close" type="button" aria-label="关闭章节目录" @click="closeCatalog">
          <X :size="20" aria-hidden="true" />
        </button>
      </div>
      <NovelCatalog
        v-if="mobileCatalogOpen"
        ref="mobileCatalog"
        :chapters="chapters"
        :current-index="book.chapterIndex"
        :disabled="saving"
        @select="selectChapter"
      />
      <div class="reader-catalog-footer"><span>第 {{ book.chapterIndex + 1 }} / {{ chapters.length }} 章</span><span>{{ progress }}%</span></div>
    </dialog>
  </div>
</template>

<style scoped src="./NovelReader.css"></style>
