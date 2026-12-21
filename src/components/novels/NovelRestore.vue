<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { Download } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import type { NovelBook } from '../../types/novel'
import { getNovelDisplayInfo } from '../../services/novelDisplay'
import { downloadGithubNovel, downloadGithubNovelCover } from '../../services/githubNovels'
import { decodeNovelText, parseNovelText } from '../../services/novelParser'
import { getNovelCacheRevision, restoreNovelContents } from '../../services/novelStorage'
import { useOffline } from '../../composables/useOffline'

const props = defineProps<{ book: NovelBook }>()
const emit = defineEmits<{ restored: [positionLost: boolean] }>()
const offline = useOffline()
const title = computed(() => getNovelDisplayInfo(props.book.title).title)
const busy = ref(false)
const error = ref('')
let active = true
let controller: AbortController | null = null

onBeforeUnmount(() => {
  active = false
  controller?.abort()
})

async function restore() {
  const source = props.book.source
  if (busy.value || source.kind !== 'github') return
  const book = props.book
  const revision = getNovelCacheRevision()
  busy.value = true
  error.value = ''
  controller = new AbortController()
  try {
    const buffer = await downloadGithubNovel(source.apiUrl, controller.signal)
    if (!active) return
    const chapters = parseNovelText(decodeNovelText(buffer))
    const coverUrl = await downloadGithubNovelCover(source.apiUrl, controller.signal)
    if (!active) return
    const result = await restoreNovelContents(book, chapters, coverUrl, revision)
    if (active) emit('restored', book.offset != null && book.offset >= 0 && result.book.offset === -1)
  } catch (cause) {
    if (active) error.value = cause instanceof Error ? cause.message : '恢复正文失败，请重试。'
  } finally {
    controller = null
    busy.value = false
  }
}
</script>

<template>
  <section class="novel-restore" :aria-busy="busy">
    <span class="novel-restore-icon"><Download :size="26" aria-hidden="true" /></span>
    <h1>{{ title }}</h1>
    <p>正文缓存已清理，书架和阅读进度仍保留。</p>
    <p class="novel-restore-progress">读至第 {{ book.chapterIndex + 1 }} 章 · {{ book.chapterTitle }}</p>
    <p role="status">{{ offline ? '当前处于离线状态，请联网后重新下载 GitHub 正文。' : '重新下载原 GitHub 文件后，将从已保存的位置继续阅读。' }}</p>
    <p v-if="error" class="novel-restore-error" role="alert">{{ error }}</p>
    <div class="novel-restore-actions">
      <button class="button button-primary" type="button" :disabled="busy" @click="restore"><Download :size="17" aria-hidden="true" />{{ busy ? '正在恢复正文…' : '重新下载并继续阅读' }}</button>
      <RouterLink class="button button-secondary" :to="{ name: 'novels' }">返回书架</RouterLink>
    </div>
  </section>
</template>

<style scoped src="./NovelRestore.css"></style>
