<script setup lang="ts" generic="T extends string | number">
import { computed, ref, useAttrs, type StyleValue } from 'vue'
import { Check, ChevronDown, ChevronUp } from '@lucide/vue'
import { SelectRoot, SelectTrigger, SelectValue, SelectPortal, SelectContent, SelectViewport, SelectItem, SelectItemText, SelectItemIndicator, SelectScrollUpButton, SelectScrollDownButton } from 'reka-ui'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ modelValue: T; options: { value: T; label: string; disabled?: boolean }[]; placeholder?: string; disabled?: boolean; required?: boolean; id?: string; invalid?: boolean; compact?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
const attrs = useAttrs()
const wrapper = ref<HTMLElement | null>(null)
const open = ref(false)
const portalTarget = ref<HTMLElement>()
let nextFocus: HTMLElement | null = null
const triggerAttrs = () => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'))
const keyFor = (value: T) => `${typeof value}:${value}`
const selected = computed(() => props.options.find(option => option.value === props.modelValue))
const internalValue = computed(() => selected.value ? keyFor(selected.value.value) : undefined)

function updateValue(value: unknown) {
  const option = props.options.find(item => keyFor(item.value) === value)
  if (option) emit('update:modelValue', option.value)
}
function updateOpen(value: boolean) {
  // 保留 dialog 顶层与页面局部主题，避免阅读深色模式的选项落回浅色。
  if (value) portalTarget.value = wrapper.value?.closest('dialog') ?? wrapper.value?.closest('.app-shell') ?? document.body
  open.value = value
}
function onEscape(event: KeyboardEvent) {
  event.preventDefault()
  open.value = false
}
function onTab(event: KeyboardEvent) {
  if (event.key !== 'Tab') return
  event.preventDefault()
  const scope = wrapper.value?.closest('dialog') ?? document
  const elements = [...scope.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')].filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert], [data-app-select-content]') && element.getClientRects().length)
  const trigger = wrapper.value?.querySelector<HTMLElement>('[data-select-trigger]')
  const index = trigger ? elements.indexOf(trigger) : -1
  nextFocus = elements[index + (event.shiftKey ? -1 : 1)] ?? trigger ?? null
  open.value = false
}
function onCloseFocus(event: Event) {
  if (!nextFocus) return
  event.preventDefault()
  nextFocus.focus({ preventScroll: true })
  nextFocus = null
}
</script>

<template>
  <span ref="wrapper" class="app-select" :class="[attrs.class, { 'is-compact': compact }]" :style="attrs.style as StyleValue">
    <SelectRoot :model-value="internalValue" :open="open" :disabled="disabled" :required="required" @update:model-value="updateValue" @update:open="updateOpen">
      <SelectTrigger v-bind="triggerAttrs()" :id="id" class="app-select-trigger" data-select-trigger :aria-invalid="invalid || (attrs['aria-invalid'] as 'true' | 'false' | undefined)">
        <SelectValue :placeholder="placeholder">{{ selected?.label }}</SelectValue><ChevronDown class="app-select-chevron" :size="16" aria-hidden="true" />
      </SelectTrigger>
      <SelectPortal :to="portalTarget">
        <SelectContent class="app-select-content glass-surface" data-app-select-content :inert="!open" position="popper" :side-offset="6" :collision-padding="12" :body-lock="false" @escape-key-down="onEscape" @keydown.capture="onTab" @close-auto-focus="onCloseFocus">
          <SelectScrollUpButton class="app-select-scroll"><ChevronUp :size="14" aria-hidden="true" /></SelectScrollUpButton>
          <SelectViewport>
            <SelectItem v-for="option in options" :key="keyFor(option.value)" class="app-select-item" :value="keyFor(option.value)" :disabled="option.disabled">
              <SelectItemText>{{ option.label }}</SelectItemText><SelectItemIndicator class="app-select-item-indicator"><Check :size="16" aria-hidden="true" /></SelectItemIndicator>
            </SelectItem>
          </SelectViewport>
          <SelectScrollDownButton class="app-select-scroll"><ChevronDown :size="14" aria-hidden="true" /></SelectScrollDownButton>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </span>
</template>

<style src="./AppSelect.css"></style>
