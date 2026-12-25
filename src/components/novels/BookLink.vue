<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { useLink } from 'vue-router'
import { canAnimateBook, openBook } from '../../services/bookOpening'

const props = defineProps<{ bookId: string; removable?: boolean }>()
const emit = defineEmits<{ hold: [link: HTMLAnchorElement] }>()
const { href, navigate } = useLink({
  to: computed(() => ({ name: 'novel-reader', params: { bookId: props.bookId } })),
})

let timer: number | undefined
let held = false
let origin = { x: 0, y: 0 }

function cancelHold() {
  window.clearTimeout(timer)
  timer = undefined
}

function press(event: PointerEvent) {
  cancelHold()
  held = false
  if (!props.removable || !event.isPrimary || event.button !== 0) return
  const link = event.currentTarget as HTMLAnchorElement
  origin = { x: event.clientX, y: event.clientY }
  timer = window.setTimeout(() => {
    held = true
    emit('hold', link)
  }, 500)
}

function move(event: PointerEvent) {
  if (timer !== undefined && Math.hypot(origin.x - event.clientX, origin.y - event.clientY) > 9) cancelHold()
}

function context(event: MouseEvent) {
  // 部分触屏浏览器会将长按当作右键，保留桌面鼠标本身的右键菜单。
  if (props.removable && (held || timer !== undefined || event.button !== 2)) event.preventDefault()
}

function endTouch(event: TouchEvent) {
  // 弹窗在松手前打开，触屏合成的点击可能直接落在“移除”上。
  if (held) event.preventDefault()
}

onBeforeUnmount(cancelHold)

function open(event: MouseEvent) {
  cancelHold()
  if (held && event.detail !== 0) {
    event.preventDefault()
    return
  }
  if (!canAnimateBook()
    || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) {
    return navigate(event)
  }
  const link = event.currentTarget as HTMLElement
  const cover = link.querySelector<HTMLElement>('.book-cover')
  if (!cover) return navigate(event)
  event.preventDefault()
  openBook(cover, props.bookId, navigate)
}
</script>

<template>
  <a :href="href" :class="{ 'book-link-hold': removable }" @click="open" @contextmenu="context"
    @pointerdown="press" @pointermove="move" @pointerup="cancelHold" @pointercancel="cancelHold" @pointerleave="cancelHold"
    @touchend="endTouch"><slot /></a>
</template>

<style src="./BookLink.css"></style>
