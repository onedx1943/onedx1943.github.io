<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import NovelReader from '../components/novels/NovelReader.vue'
import NovelRestore from '../components/novels/NovelRestore.vue'
import { useNovelReader } from '../composables/useNovelReader'

const route = useRoute()
const { novel, loading, error, saving, saveError, load, move, finish, following, follow, retrySave } = useNovelReader(() => String(route.params.bookId))
const restoredAtStart = ref(false)
function onRestored(positionLost: boolean) {
  restoredAtStart.value = positionLost
  void load()
}
</script>

<template>
  <p v-if="loading" class="reader-loading" role="status">正在打开书籍…</p>
  <section v-else-if="error" class="reader-error" role="alert"><h1>暂时无法打开这本书</h1><p>{{ error }}</p><div><button type="button" class="button button-secondary" @click="load">重新打开</button><RouterLink :to="{ name: 'novels' }" class="button button-primary">返回书架</RouterLink></div></section>
  <NovelRestore v-else-if="novel && !novel.chapters.length" :book="novel.book" @restored="onRestored" />
  <NovelReader v-else-if="novel" :book="novel.book" :chapters="novel.chapters" :saving="saving" :save-error="saveError"
    :following="following" :restored-at-start="restoredAtStart" @move="move" @follow="follow" @retry-save="retrySave"
    @finish="finish" @dismiss-restore="restoredAtStart = false" />
</template>

<style scoped src="./NovelReaderPage.css"></style>
