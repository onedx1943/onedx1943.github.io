<script setup lang="ts">
import { CircleCheck, WifiOff } from '@lucide/vue'
import { prepareOffline, shellState, useOffline } from '../../composables/useOffline'

defineProps<{ showVersion?: boolean }>()
const production = import.meta.env.PROD
const commit = import.meta.env.BUILD_COMMIT
const offline = useOffline()
</script>

<template>
  <div v-if="production && (showVersion || offline || shellState !== 'ready')" class="offline-status icon-swap" role="status">
    <WifiOff v-if="offline" :size="14" aria-hidden="true" />
    <CircleCheck v-else-if="shellState === 'ready'" :size="14" aria-hidden="true" />
    <span v-if="shellState === 'ready'">
      {{ offline ? '当前离线，可阅读已保存正文' : '已可离线启动' }}
      <small v-if="showVersion && commit">离线版本 <code>{{ commit }}</code></small>
    </span>
    <span v-else-if="shellState === 'preparing'">正在准备离线启动…</span>
    <span v-else-if="shellState === 'unsupported'">当前浏览器环境不支持离线启动</span>
    <template v-else>
      <span>离线准备未完成，请联网重试</span>
      <button type="button" @click="prepareOffline(true)">重试</button>
    </template>
  </div>
</template>

<style scoped src="./OfflineStatus.css"></style>
