<script setup lang="ts">
import { X } from '@lucide/vue'
import IconButton from './IconButton.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ open: boolean; title: string; busy?: boolean; hideHeader?: boolean; origin?: DOMRect }>()
const emit = defineEmits<{ close: [] }>()
const headingId = `dialog-${crypto.randomUUID()}`

function show(element: Element) {
  if (!(element instanceof HTMLDialogElement)) return
  const active = document.activeElement
  const rect = props.origin ?? (active && active !== document.body ? active.getBoundingClientRect() : null)
  if (rect?.width) {
    element.style.setProperty('--from-x', `${rect.left + (rect.width - window.innerWidth) / 2}px`)
    element.style.setProperty('--from-y', `${rect.top + (rect.height - window.innerHeight) / 2}px`)
  }
  if (props.origin) {
    element.style.setProperty('--from-width', `${props.origin.width}px`)
    element.style.setProperty('--from-height', `${props.origin.height}px`)
  }
  element.showModal()
}

function release(element: Element) {
  // 插槽随旧节点一起退场，先解除模态并回焦，避免清空数据后闪出空弹窗。
  if (!(element instanceof HTMLDialogElement)) return
  element.close()
  element.inert = true
}

function requestClose() {
  if (!props.busy) emit('close')
}
</script>

<template>
  <Transition name="dialog" appear @enter="show" @before-leave="release">
    <dialog v-if="open" v-bind="$attrs" class="app-dialog" :aria-label="hideHeader ? title : undefined"
      :aria-labelledby="hideHeader ? undefined : headingId" @cancel.prevent="requestClose">
      <header v-if="!hideHeader" class="dialog-heading">
        <h2 :id="headingId" tabindex="-1" autofocus>{{ title }}</h2>
        <IconButton plain label="关闭弹窗" :disabled="busy" @click="requestClose"><X :size="20" aria-hidden="true" /></IconButton>
      </header>
      <slot />
    </dialog>
  </Transition>
</template>

<style scoped src="./AppDialog.css"></style>
