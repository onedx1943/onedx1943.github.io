<script setup lang="ts">
import { nextTick, onUnmounted, ref, useId } from 'vue'
import { Ellipsis } from '@lucide/vue'

defineProps<{ label: string; disabled?: boolean; glass?: boolean }>()
const menuId = useId()
const trigger = ref<HTMLButtonElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const open = ref(false)
const position = ref({ top: '0px', left: '0px', transformOrigin: 'top right' })

function items() { return Array.from(menu.value?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') ?? []) }
function dismiss() { menu.value?.hidePopover() }
function removeViewportListeners() {
  window.removeEventListener('scroll', dismiss, true)
  window.removeEventListener('resize', dismiss)
}
onUnmounted(removeViewportListeners)
function syncOpen() {
  open.value = menu.value?.matches(':popover-open') ?? false
  removeViewportListeners()
  if (!open.value || !trigger.value || !menu.value) return
  window.addEventListener('scroll', dismiss, true)
  window.addEventListener('resize', dismiss)
  const anchor = trigger.value.getBoundingClientRect()
  const height = menu.value.offsetHeight
  const width = menu.value.offsetWidth
  const above = anchor.bottom + height + 8 > window.innerHeight
  const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8))
  position.value = {
    top: `${Math.max(8, above ? anchor.top - height - 6 : anchor.bottom + 6)}px`,
    left: `${left}px`,
    transformOrigin: `${anchor.left + anchor.width / 2 - left}px ${above ? 'bottom' : 'top'}`,
  }
}
async function openWithKeyboard() {
  menu.value?.showPopover()
  syncOpen()
  await nextTick()
  items()[0]?.focus()
}
function select(event: MouseEvent) {
  if (!(event.target instanceof Element) || !event.target.closest('button:not(:disabled), a[href]')) return
  menu.value?.hidePopover()
  // 后续弹窗打开时，让浏览器记录常驻入口，避免关闭后焦点落到已隐藏的菜单项。
  trigger.value?.focus({ preventScroll: true })
}
function navigate(event: KeyboardEvent) {
  const controls = items()
  const index = controls.indexOf(document.activeElement as HTMLElement)
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    controls[(index + (event.key === 'ArrowDown' ? 1 : controls.length - 1)) % controls.length]?.focus()
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    controls[event.key === 'Home' ? 0 : controls.length - 1]?.focus()
  }
}
</script>

<template>
  <div class="app-action-menu">
    <button ref="trigger" type="button" class="action-menu-trigger" :class="{ 'glass-action': glass }" :disabled="disabled" :aria-label="label" :title="label" :aria-expanded="open" :aria-controls="menuId" :popovertarget="menuId" @keydown.down.prevent="openWithKeyboard">
      <slot name="trigger"><Ellipsis :size="20" aria-hidden="true" /></slot>
    </button>
    <div :id="menuId" ref="menu" class="action-menu-content glass-surface" popover="auto" role="group" :aria-label="label" :style="position" :inert="!open" @toggle="syncOpen" @click.capture="select" @keydown="navigate"><slot /></div>
  </div>
</template>

<style scoped src="./AppActionMenu.css"></style>
