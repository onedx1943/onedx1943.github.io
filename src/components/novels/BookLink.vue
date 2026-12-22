<script setup lang="ts">
import { computed } from 'vue'
import { useLink } from 'vue-router'
import { openBook } from '../../services/bookOpening'

const props = defineProps<{ bookId?: string }>()
const { href, navigate } = useLink({
  to: computed(() => props.bookId
    ? { name: 'novel-reader', params: { bookId: props.bookId } }
    : { name: 'novels' }),
})

function open(event: MouseEvent) {
  if (!props.bookId || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) {
    return navigate(event)
  }
  const link = event.currentTarget as HTMLElement
  const cover = (link.closest('[data-book-source]') ?? link).querySelector<HTMLElement>('.book-cover')
  if (!cover) return navigate(event)
  event.preventDefault()
  openBook(cover, props.bookId, navigate)
}
</script>

<template>
  <a :href="href" @click="open"><slot /></a>
</template>

<style src="./BookLink.css"></style>
