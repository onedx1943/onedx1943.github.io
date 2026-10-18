<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import NovelReader from '../components/novels/NovelReader.vue'
import NovelListening from '../components/novels/NovelListening.vue'
import NovelRestore from '../components/novels/NovelRestore.vue'
import { useNovelReader } from '../composables/useNovelReader'
import { useSpeechPlayer } from '../composables/useSpeechPlayer'

const route = useRoute()
const player = useSpeechPlayer()
const { novel, loading, error, saving, saveError, load, selectChapter, retrySave } = useNovelReader(() => String(route.params.bookId))
</script>

<template>
  <p v-if="loading" class="reader-loading" role="status">正在打开书籍…</p>
  <section v-else-if="error" class="reader-error" role="alert"><h1>暂时无法打开这本书</h1><p>{{ error }}</p><div><button type="button" class="button button-secondary" @click="load">重新打开</button><RouterLink :to="{ name: 'novels' }" class="button button-primary">返回书架</RouterLink></div></section>
  <NovelRestore v-else-if="novel && !novel.chapters.length" :book="novel.book" @restored="load" />
  <NovelReader v-else-if="novel" :book="novel.book" :chapters="novel.chapters" :saving="saving" :save-error="saveError" @select-chapter="selectChapter" @retry-save="retrySave">
    <template #listening><NovelListening :novel="novel" :disabled="saving" @start="player.start(novel)" /></template>
  </NovelReader>
</template>

<style scoped src="./NovelReaderPage.css"></style>
