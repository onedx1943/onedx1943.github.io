<script setup lang="ts">
import { CircleCheck, WifiOff } from '@lucide/vue'
import { prepareOffline, shellRevision, shellState, useOffline } from '../../composables/useOffline'

const production = import.meta.env.PROD
const offline = useOffline()
</script>

<template>
  <div v-if="production" class="offline-status" role="status">
    <WifiOff v-if="offline" :size="14" aria-hidden="true" />
    <CircleCheck v-else-if="shellState === 'ready'" :size="14" aria-hidden="true" />
    <span v-if="shellState === 'ready'" :title="'离线版本 ' + shellRevision">
      {{ offline ? '当前离线，可阅读已保存正文' : '已可离线启动' }}
      <small>{{ shellRevision.slice(0, 7) }}</small>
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
