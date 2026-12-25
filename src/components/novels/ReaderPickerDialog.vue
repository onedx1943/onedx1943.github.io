<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

defineProps<{ label: string; maskLabel?: string }>()
const emit = defineEmits<{ open: []; close: [] }>()
const dialog = ref<HTMLDialogElement>()
const visible = ref(true)
// 子弹窗在长按中打开时，松手产生的 click 可能以外层 dialog 为目标。
const pressedBackdrop = ref(false)

function close() {
  visible.value = false
}

// 等步进器完成初始定位后打开，让原生弹窗聚焦可见的滑块。
onMounted(async () => {
  await nextTick()
  dialog.value?.showModal()
  emit('open')
})
// 退场期间保留模态，卸载时由原生弹窗把焦点还给触发按钮。
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <Transition name="reader-picker" appear @after-leave="emit('close')">
    <dialog v-show="visible" ref="dialog" class="reader-picker" :aria-label="label" :inert="!visible"
      @cancel.stop.prevent="close" @keydown.stop @pointerup.stop
      @pointerdown.stop="pressedBackdrop = $event.target === $event.currentTarget"
      @click.stop.self="pressedBackdrop && !maskLabel && close()">
      <button v-if="maskLabel" class="picker-mask" type="button" :aria-label="maskLabel" tabindex="-1" @click="close" />
      <slot :close="close" />
    </dialog>
  </Transition>
</template>

<style scoped src="./ReaderPickerDialog.css"></style>
