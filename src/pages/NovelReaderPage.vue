<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import NovelReader from '../components/novels/NovelReader.vue'
import NovelRestore from '../components/novels/NovelRestore.vue'
import { useNovelReader } from '../composables/useNovelReader'
import { cancelOpening, readerReady } from '../services/bookOpening'

const route = useRoute()
const router = useRouter()
function onMissing() {
  if (route.redirectedFrom?.path === '/') void router.replace({ name: 'novels' })
}
const { novel, loading, error, saving, saveError, load, move, finish, following, follow, retrySave } = useNovelReader(() => String(route.params.bookId), onMissing)
watch(loading, busy => {
  if (!busy) readerReady(String(route.params.bookId), !!novel.value?.chapters.length)
}, { flush: 'post', immediate: true })
onBeforeUnmount(cancelOpening)

const restoredAtStart = ref(false)
function onRestored(positionLost: boolean) {
  restoredAtStart.value = positionLost
  void load()
}

async function onRemoved(id: string) {
  if (novel.value?.book.id !== id) return
  // 先卸载正文与封面，避免写回已移除的书或向不存在的封面合书。
  novel.value = null
  await nextTick()
  await router.replace({ name: 'novels' })
}
</script>

<template>
  <p v-if="loading" class="reader-loading" role="status">正在打开书籍…</p>
  <section v-else-if="error" class="reader-error" role="alert"><h1>暂时无法打开这本书</h1><p>{{ error }}</p><div><button type="button" class="button button-secondary" @click="load">重新打开</button><RouterLink :to="{ name: 'novels' }" class="button button-primary">返回书架</RouterLink></div></section>
  <NovelRestore v-else-if="novel && !novel.chapters.length" :book="novel.book" @restored="onRestored" />
  <NovelReader v-else-if="novel" :book="novel.book" :chapters="novel.chapters" :saving="saving" :save-error="saveError"
    :following="following" :restored-at-start="restoredAtStart" @move="move" @follow="follow" @retry-save="retrySave"
    @finish="finish" @removed="onRemoved" @dismiss-restore="restoredAtStart = false" />
</template>

<style scoped src="./NovelReaderPage.css"></style>
