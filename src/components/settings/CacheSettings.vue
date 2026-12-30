<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { HardDrive } from '@lucide/vue'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import AppDialog from '../common/AppDialog.vue'
import AppToast from '../common/AppToast.vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { clearMusicCache } from '../../services/musicStorage'
import { clearDownloadedData } from '../../services/siteData'

type CleanupType = 'images' | 'lyrics' | 'audio' | 'site'
const actions = [
  { type: 'images', label: '清理图片', title: '音乐封面', description: '删除音乐封面缓存，保留音频和歌单。' },
  { type: 'lyrics', label: '清理歌词', title: '歌词', description: '删除已缓存的歌词，再次播放时重新获取。' },
  { type: 'audio', label: '清理全部音频', title: '离线音频', description: '删除离线音频，保留歌单中的歌曲。' },
] as const
const library = useMusicLibrary()
const selected = ref<CleanupType | null>(null)
const saving = ref(false)
const loading = ref(false)
const usage = ref<number | null>(null)
const quota = ref<number | null>(null)
const estimateMessage = ref('')
const error = ref('')
const toast = ref<InstanceType<typeof AppToast>>()
const blocked = computed(() => saving.value || library.busy.value || library.loading.value)
const selectedAction = computed(() => actions.find((action) => action.type === selected.value))
const cleanupLabel = computed(() => selected.value === 'site' ? '清理下载内容' : selectedAction.value?.label ?? '清理缓存')

function byteParts(bytes: number | null) {
  if (bytes === null) return null
  if (bytes < 1024) return { value: bytes, precision: 0, unit: 'B' }
  if (bytes < 1024 ** 2) return { value: bytes / 1024, precision: 1, unit: 'KB' }
  if (bytes < 1024 ** 3) return { value: bytes / 1024 ** 2, precision: 1, unit: 'MB' }
  return { value: bytes / 1024 ** 3, precision: 2, unit: 'GB' }
}
const used = computed(() => byteParts(usage.value))
const capacity = computed(() => byteParts(quota.value))

async function refreshEstimate() {
  if (loading.value) return
  loading.value = true
  estimateMessage.value = ''
  try {
    if (!navigator.storage?.estimate) {
      estimateMessage.value = '当前浏览器暂不支持空间统计。'
      return
    }
    const estimate = await navigator.storage.estimate()
    usage.value = estimate.usage ?? null
    quota.value = estimate.quota ?? null
    if (usage.value === null) estimateMessage.value = '浏览器未返回本站的空间占用。'
  } catch {
    estimateMessage.value = '暂时无法读取空间占用，请稍后刷新。'
  } finally { loading.value = false }
}

function requestCleanup(type: CleanupType) {
  error.value = ''
  selected.value = type
}

async function cleanup() {
  const type = selected.value
  if (!type || blocked.value) return
  const label = cleanupLabel.value
  saving.value = true
  error.value = ''
  try {
    if (type === 'site') {
      await clearDownloadedData()
    } else await clearMusicCache(type)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '清理失败，请重试。'
    return
  } finally {
    await Promise.all([library.load(), refreshEstimate()])
    saving.value = false
  }
  // 按钮恢复可用后再关闭模态，原生回焦才能落到清理入口。
  selected.value = null
  await nextTick()
  toast.value?.show(`${label}完成。`)
}

onMounted(refreshEstimate)
</script>

<template>
  <div class="cache-panel">
    <div class="cache-usage">
      <HardDrive :size="22" aria-hidden="true" />
      <div class="cache-usage-copy">
        <h3 v-if="used">本站已使用约 <AppAnimatedNumber :key="used.unit" :value="used.value" :precision="used.precision" /> {{ used.unit }}</h3>
        <h3 v-else>本站存储空间</h3>
        <p v-if="loading || estimateMessage" role="status">{{ estimateMessage || '正在读取存储空间…' }}</p>
        <p v-else-if="capacity">浏览器可分配约 {{ capacity.value.toFixed(capacity.precision) }} {{ capacity.unit }}</p>
      </div>
      <button class="button" type="button" :disabled="loading || saving" @click="refreshEstimate">{{ loading ? '读取中…' : '刷新' }}</button>
      <div v-if="usage !== null && quota !== null && quota > 0" class="cache-usage-meter" aria-hidden="true"><i :style="{ transform: `scaleX(${Math.min(1, usage / quota)})` }"></i></div>
    </div>
    <div v-for="action in actions" :key="action.type" class="cache-action-row">
      <div><h3>{{ action.title }}</h3><p>{{ action.description }}</p></div>
      <button class="button" type="button" :disabled="blocked" :aria-label="action.label" @click="requestCleanup(action.type)">清理</button>
    </div>
    <div class="cache-action-row cache-reset-row">
      <div><h3>全部下载内容</h3><p>清除音乐、语音包、已下载字体、GitHub 书籍正文、封面、歌词和旧版数据，保留本地导入的书籍、自定义字体和新版用户数据。</p></div>
      <button class="button cache-danger" type="button" :disabled="blocked" aria-label="清理下载内容" @click="requestCleanup('site')">清理</button>
    </div>
    <AppToast ref="toast" success />
    <AppDialog :open="selected !== null" :title="`确认${cleanupLabel}`" :busy="saving" @close="selected = null">
      <div class="cache-confirm">
        <p v-if="selected === 'site'">此操作会清除音乐、内置语音包、已下载字体、GitHub 书籍正文、封面、歌词和全部旧版数据，保留新版书架、进度、歌单、设置、Token 及本地导入的书籍和自定义字体。使用内置语音或 GitHub 正文的听书会停止，语音包和正文可重新下载。</p>
        <p v-else>{{ selectedAction?.description }}书籍、阅读进度和设置将保留。</p>
        <p v-if="error" class="cache-feedback" role="alert">{{ error }}</p>
        <div class="cache-confirm-actions">
          <button class="button" type="button" :disabled="saving" @click="selected = null">取消</button>
          <button class="button button-primary" type="button" :disabled="blocked" @click="cleanup">{{ saving ? '正在清理…' : cleanupLabel }}</button>
        </div>
      </div>
    </AppDialog>
  </div>
</template>

<style scoped src="./CacheSettings.css"></style>
