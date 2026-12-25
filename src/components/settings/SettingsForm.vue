<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue'
import { RouterLink } from 'vue-router'

defineProps<{
  label: string
  hash?: string
  compact?: boolean
  disabled?: boolean
  feedback: string
  error: boolean
}>()
const emit = defineEmits<{ save: []; cancel: [] }>()
</script>

<template>
  <form class="settings-form" :class="{ 'is-compact': compact }" :aria-label="label" @submit.prevent="emit('save')">
    <slot name="heading" />
    <div class="settings-form-body">
      <slot />
      <RouterLink v-if="compact && hash" class="settings-link" :to="{ name: 'settings', hash }" @click="emit('cancel')">
        前往设置 <ArrowUpRight :size="15" aria-hidden="true" />
      </RouterLink>
    </div>
    <div class="settings-form-footer">
      <div class="settings-actions" :class="{ 'has-preview': $slots.preview }">
        <slot name="preview" />
        <button v-if="compact" class="button" type="button" @click="emit('cancel')">取消</button>
        <button class="button button-primary" type="submit" :disabled="disabled">{{ compact ? '保存设置' : '保存' + label }}</button>
      </div>
      <p v-if="feedback" class="settings-feedback" :class="{ 'is-error': error }" role="status">{{ feedback }}</p>
    </div>
  </form>
</template>

<style scoped src="./SettingsForm.css"></style>
