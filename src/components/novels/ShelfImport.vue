<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, shallowRef } from 'vue'
import { CircleAlert } from '@lucide/vue'
import AppDialog from '../common/AppDialog.vue'
import AppToast from '../common/AppToast.vue'
import NovelImportMenu from './NovelImportMenu.vue'
import NovelImport from './NovelImport.vue'
import { checkNovelName, DuplicateNovelError, saveNovel } from '../../services/novelStorage'
import { decodeNovelText, parseNovelText } from '../../services/novelParser'
import type { NovelBook } from '../../types/novel'

const props = defineProps<{ fallback?: HTMLButtonElement }>()
const emit = defineEmits<{ imported: [book: NovelBook] }>()
const menu = ref<InstanceType<typeof NovelImportMenu>>()
const trigger = shallowRef<HTMLButtonElement>()
const picker = ref<HTMLInputElement>()
const toast = ref<InstanceType<typeof AppToast>>()
const toastTitle = ref('')
const github = ref(false)
const busy = ref(false)
let origin: HTMLButtonElement | undefined
let pointer = false
let active = true
onBeforeUnmount(() => { active = false })

function open(event: MouseEvent) {
  if (busy.value) return
  const button = event.currentTarget as HTMLButtonElement
  pointer = event.detail > 0
  toast.value?.hide()
  button.focus({ preventScroll: true })
  origin = trigger.value = button
  menu.value?.open(button)
}
defineExpose({ open, trigger })

function restoreFocus() {
  const button = origin?.isConnected ? origin : props.fallback
  if (!button) return
  if (document.activeElement === document.body || document.activeElement === picker.value) {
    button.focus({ preventScroll: true })
  }
  // WebKit 轻触关闭原生弹窗后也可能匹配 :focus-visible，仅抑制本次回焦的轮廓。
  if (pointer && button.matches(':focus-visible') && !button.hasAttribute('data-pointer-return')) {
    button.setAttribute('data-pointer-return', '')
    button.addEventListener('blur', () => button.removeAttribute('data-pointer-return'), { once: true })
  }
}

function closeMenu() {
  trigger.value = undefined
  restoreFocus()
}

function closeGithub() {
  github.value = false
  void nextTick(restoreFocus)
}

function chooseFile() {
  const input = picker.value!
  const file = input.files?.[0]
  input.value = ''
  restoreFocus()
  if (file) void importLocal(file)
}

async function importLocal(file: File, count = 1) {
  if (busy.value) return
  busy.value = true
  try {
    if (count > 1) throw new Error('一次只能选择一个 TXT 文件，请重新选择。')
    if (!/\.txt$/i.test(file.name)) throw new Error('请选择 TXT 文件。')
    await checkNovelName(file.name)
    const buffer = await file.arrayBuffer()
    if (!active) return
    const book = await saveNovel(file.name, { kind: 'local' }, parseNovelText(decodeNovelText(buffer)))
    if (!active) return
    const hadFocus = document.activeElement === origin
    emit('imported', book)
    if (hadFocus) void nextTick(restoreFocus)
  } catch (cause) {
    if (!active) return
    toastTitle.value = cause instanceof DuplicateNovelError ? '已跳过同名书籍' : '导入失败'
    toast.value?.show(cause instanceof Error ? cause.message : '请检查文件后重试。')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <NovelImportMenu ref="menu" @close="closeMenu" @github="github = true"
    @pointerdown.capture="pointer = true" @keydown.capture="pointer = false"
    @local="picker?.click()" @drop="importLocal($event[0], $event.length)" />
  <input ref="picker" hidden type="file" accept=".txt,text/plain" @change="chooseFile" @cancel="restoreFocus" />
  <AppToast ref="toast" v-slot="{ message }" class="import-toast" role="alert">
    <CircleAlert :size="20" aria-hidden="true" />
    <div><strong>{{ toastTitle }}</strong><span>{{ message }}</span></div>
  </AppToast>
  <AppDialog class="github-import" :open="github" title="从 GitHub 导入" hide-header :busy="busy" @close="closeGithub"
    @pointerdown.capture="pointer = true" @keydown.capture="pointer = false">
    <NovelImport v-if="github" @close="closeGithub" @busy="busy = $event" @imported="emit('imported', $event)" />
  </AppDialog>
</template>

<style scoped src="./ShelfImport.css"></style>
