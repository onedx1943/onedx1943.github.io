<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId } from 'vue'
import { ChevronRight, FolderOpen } from '@lucide/vue'
import GithubMark from './GithubMark.vue'

const emit = defineEmits<{ local: []; github: [origin: DOMRect]; drop: [files: FileList]; close: [] }>()
const description = useId()
const dialog = ref<HTMLDialogElement>()
const menu = ref<HTMLElement>()
const local = ref<HTMLButtonElement>()
const github = ref<HTMLButtonElement>()
const dragging = ref(false)
const forwarding = ref(false)
const position = ref({})
let trigger: HTMLButtonElement | null = null

function place() {
  if (!dialog.value || !menu.value || !trigger) return
  const area = dialog.value.getBoundingClientRect()
  const anchor = trigger.getBoundingClientRect()
  const center = anchor.left + anchor.width / 2 - area.left
  const width = menu.value.offsetWidth
  const left = Math.max(0, Math.min(center - width / 2, area.width - width))
  const below = area.bottom - anchor.bottom - 6
  const above = anchor.top - area.top - 6
  const flip = below < menu.value.scrollHeight && above > below
  position.value = {
    left: `${left}px`,
    [flip ? 'bottom' : 'top']: `${area.height - (flip ? above : below)}px`,
    '--room': `${flip ? above : below}px`,
    '--tip': `${center - left}px`,
    '--edge': flip ? '100%' : '0%',
  }
}

function open(button: HTMLButtonElement) {
  trigger = button
  forwarding.value = false
  const element = dialog.value!
  element.inert = false
  element.showModal()
  place()
  window.addEventListener('resize', place)
}

function close() {
  window.removeEventListener('resize', place)
  dragging.value = false
  const element = dialog.value!
  element.close()
  element.inert = true
  trigger = null
  emit('close')
}

async function chooseGithub() {
  const origin = menu.value!.getBoundingClientRect()
  // 先停用旧遮罩的退场，再交给新窗口，避免两个原生模态叠加变暗。
  forwarding.value = true
  await nextTick()
  close()
  emit('github', origin)
}

function drop(event: DragEvent) {
  const files = event.dataTransfer?.files
  if (!files?.length) return
  close()
  emit('drop', files)
}

onBeforeUnmount(() => window.removeEventListener('resize', place))
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="import-menu" :class="{ forwarding }" aria-label="导入书籍" :aria-describedby="description"
    @click.self="close" @cancel.prevent="close" @wheel.self.prevent @touchmove.self.prevent
    @dragover.prevent @drop.prevent @keydown.home.prevent="local?.focus()" @keydown.end.prevent="github?.focus()">
    <section class="menu-panel" :style="position">
      <div ref="menu" class="menu-content">
        <header>
          <h2 tabindex="-1" autofocus @keydown.down.prevent="local?.focus()" @keydown.up.prevent="github?.focus()">导入书籍</h2>
          <p :id="description">仅支持 UTF-8 编码的 TXT 文件</p>
        </header>
        <button ref="local" type="button" :class="{ dragging }" @keydown.up.down.prevent="github?.focus()"
          @dragover.prevent="dragging = !!$event.dataTransfer?.types.includes('Files')" @dragleave="dragging = false"
          @drop.prevent="drop" @click="close(); emit('local')">
          <FolderOpen :size="25" :stroke-width="1.75" aria-hidden="true" />从本地导入<ChevronRight :size="18" aria-hidden="true" />
        </button>
        <button ref="github" type="button" aria-haspopup="dialog" @keydown.up.down.prevent="local?.focus()" @click="chooseGithub">
          <GithubMark aria-hidden="true" />从 GitHub 导入<ChevronRight :size="18" aria-hidden="true" />
        </button>
      </div>
    </section>
  </dialog>
</template>

<style scoped src="./NovelImportMenu.css"></style>
