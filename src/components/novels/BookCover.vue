<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import coverArt from '../../assets/book-cover-art.png'

const props = defineProps<{ title: string; bookId: string; coverUrl?: string }>()
const imageFailed = ref(false)
const showCover = computed(() => !!props.coverUrl && !imageFailed.value)
watch(() => props.coverUrl, () => { imageFailed.value = false })

const backgroundPosition = computed(() => {
  let hash = 0
  for (const character of props.bookId) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return `${(hash % 4) * 100 / 3}%`
})
</script>

<template>
  <div
    class="book-cover"
    :data-book-id="bookId"
    :style="{ backgroundImage: `url(${coverArt})`, backgroundPositionX: backgroundPosition }"
    aria-hidden="true"
  >
    <img v-if="showCover" class="book-cover-image" :src="coverUrl" alt="" @error="imageFailed = true" />
    <strong v-else>{{ title }}</strong>
  </div>
</template>

<style scoped src="./BookCover.css"></style>
