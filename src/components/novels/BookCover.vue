<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ReadingSeal from './ReadingSeal.vue'

const props = defineProps<{ title: string; bookId: string; coverUrl?: string; author?: string }>()
const imageFailed = ref(false)
const showCover = computed(() => !!props.coverUrl && !imageFailed.value)
watch(() => props.coverUrl, () => { imageFailed.value = false })

const edition = computed(() => {
  let hash = 0
  for (const character of props.bookId) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return hash % 4
})
</script>

<template>
  <div
    class="book-cover"
    :data-book-id="bookId"
    :data-edition="edition"
    aria-hidden="true"
  >
    <img v-if="showCover" class="book-cover-image" :src="coverUrl" alt="" @error="imageFailed = true" />
    <div v-else class="binding">
      <div class="title-strip">
        <strong>{{ title }}</strong>
        <ReadingSeal v-if="!author" kind="book" />
      </div>
      <div v-if="author" class="signature">
        <span>{{ author }} 著</span>
        <ReadingSeal kind="book" />
      </div>
    </div>
  </div>
</template>

<style scoped src="./BookCover.css"></style>
