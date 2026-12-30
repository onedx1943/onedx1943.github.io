<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { BookOpen, Headphones, Music2, RefreshCw } from '@lucide/vue'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import AppDialog from '../common/AppDialog.vue'
import AppToast from '../common/AppToast.vue'
import IconButton from '../common/IconButton.vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'
import { clearDownloadedData, type CleanupFailure, type CleanupType } from '../../services/siteData'

const props = defineProps<{ active: boolean }>()
interface CacheItem { type: CleanupType; title: string; description: string }
const groups: { title: string; icon: typeof BookOpen; items: CacheItem[] }[] = [
  { title: '阅读', icon: BookOpen, items: [
    { type: 'books', title: 'GitHub 正文与封面', description: 'GitHub 书籍会停播，下次阅读需重新下载。保留书签、进度和本地 TXT。' },
    { type: 'pagination', title: '书籍分页', description: '下次阅读时重新计算页码，正文和进度不变。' },
    { type: 'fonts', title: '开源字体', description: '取消字体下载并移除开源字体，保留自定义字体和排版设置。' },
  ] },
  { title: '听书', icon: Headphones, items: [
    { type: 'voices', title: '内置语音包', description: '内置人声会停播，再次使用需重新下载。保留听书进度和设置。' },
  ] },
  { title: '音乐', icon: Music2, items: [
    { type: 'audio', title: '离线音频', description: '取消预下载，下次播放需联网。保留歌单、收藏和播放记录。' },
    { type: 'images', title: '音乐封面', description: '再次播放时从音频读取封面，音频和歌单不变。' },
    { type: 'lyrics', title: '歌词', description: '下次播放时联网获取歌词，音频不受影响。' },
  ] },
]
const actions = groups.flatMap(group => group.items)
const library = useMusicLibrary()
const selected = ref<CleanupType | 'all' | null>(null)
const saving = ref(false)
const loading = ref(false)
const usage = ref<number | null>(null)
const quota = ref<number | null>(null)
const estimateMessage = ref('')
const legacyError = ref('')
const failures = ref<CleanupFailure[]>([])
const toast = ref<InstanceType<typeof AppToast>>()
const selectedAction = computed(() => actions.find(action => action.type === selected.value))
const cleanupLabel = computed(() => selectedAction.value ? '清理' + selectedAction.value.title : '清理全部')

function blocked(type: CleanupType | 'all' | null) {
  const music = type === 'all' || type === 'audio' || type === 'images' || type === 'lyrics'
  return saving.value || loading.value || (music && (library.busy.value || library.loading.value))
}

function byteParts(bytes: number | null) {
  if (bytes === null) return null
  if (bytes < 1024) return { value: bytes, precision: 0, unit: 'B' }
  if (bytes < 1024 ** 2) return { value: bytes / 1024, precision: 1, unit: 'KB' }
  if (bytes < 1024 ** 3) return { value: bytes / 1024 ** 2, precision: 1, unit: 'MB' }
  return { value: bytes / 1024 ** 3, precision: 2, unit: 'GB' }
}
const used = computed(() => byteParts(usage.value))
const capacity = computed(() => byteParts(quota.value))

async function readEstimate() {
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
  }
}

async function refreshEstimate() {
  if (loading.value || saving.value) return
  loading.value = true
  try {
    const [failure] = await clearDownloadedData(['legacy'])
    legacyError.value = failure?.message ?? ''
    await readEstimate()
  } finally { loading.value = false }
}

function requestCleanup(type: CleanupType | 'all') {
  failures.value = []
  selected.value = type
}

async function cleanup() {
  const type = selected.value
  if (!type || blocked(type)) return
  const types: CleanupType[] = failures.value.length ? failures.value.map(item => item.type)
    : type === 'all' ? [...actions.map(item => item.type), 'legacy'] : [type]
  saving.value = true
  try {
    failures.value = await clearDownloadedData(types, type === 'all')
    if (types.includes('legacy')) legacyError.value = failures.value.find(item => item.type === 'legacy')?.message ?? ''
    await readEstimate()
  } finally {
    saving.value = false
  }
  if (failures.value.length) return
  const message = type === 'all' ? '全部缓存已清理' : `${selectedAction.value?.title}已清理`
  // 先让触发按钮恢复可用，再关闭模态，确保键盘能回到原入口。
  await nextTick()
  selected.value = null
  await nextTick()
  toast.value?.show(message)
}

// 其他设置分组也会挂载此组件，等用户查看本地数据时再处理旧站数据。
watch(() => props.active, active => { if (active) void refreshEstimate() }, { immediate: true })
</script>

<template>
  <div class="cache-panel">
    <div class="cache-usage">
      <div class="cache-usage-copy">
        <h3 v-if="used">本站已用约 <strong><AppAnimatedNumber :key="used.unit" :value="used.value" :precision="used.precision" /> {{ used.unit }}</strong></h3>
        <h3 v-else>本站用量</h3>
        <p v-if="loading || estimateMessage" role="status">{{ estimateMessage || '正在统计…' }}</p>
        <p v-else-if="capacity">浏览器配额约 {{ capacity.value.toFixed(capacity.precision) }} {{ capacity.unit }}</p>
      </div>
      <IconButton plain label="刷新空间占用" :disabled="loading || saving" @click="refreshEstimate"><RefreshCw :size="18" aria-hidden="true" /></IconButton>
      <div v-if="usage !== null && quota !== null && quota > 0" class="cache-usage-meter" aria-hidden="true"><i :style="{ transform: `scaleX(${Math.min(1, usage / quota)})` }"></i></div>
    </div>
    <p v-if="legacyError" class="cache-feedback" role="alert">{{ legacyError }}</p>
    <p v-else class="cache-note">统计时自动清理旧站数据（含工时记录）</p>
    <section v-for="group in groups" :key="group.title" class="cache-group">
      <h3><component :is="group.icon" :size="18" aria-hidden="true" />{{ group.title }}</h3>
      <div>
        <button v-for="item in group.items" :key="item.type" type="button" class="cache-item"
          :disabled="blocked(item.type)" :aria-label="'清理' + item.title" @click="requestCleanup(item.type)">
          <span>{{ item.title }}</span><span>清理</span>
        </button>
      </div>
    </section>
    <div class="cache-reset-row">
      <p>保留本地导入、进度和设置</p>
      <button class="button cache-danger" type="button" :disabled="blocked('all')" @click="requestCleanup('all')">清理全部</button>
    </div>
    <AppToast ref="toast" success />
    <AppDialog :open="selected !== null" :title="`${cleanupLabel}？`" :busy="saving" @close="selected = null">
      <div class="cache-confirm">
        <template v-if="selected === 'all'">
          <p>清理以上 {{ actions.length }} 项缓存和旧站数据。音乐和下载会停止，内置人声和 GitHub 书籍会停播。</p>
          <p>保留本地 TXT、自定义字体、书架、歌单、个人记录、设置和离线启动资源。</p>
        </template>
        <p v-else>{{ selectedAction?.description }}</p>
        <div v-if="failures.length" class="cache-feedback" role="alert">
          <p v-for="failure in failures" :key="failure.type"><strong v-if="selected === 'all'">{{ actions.find(item => item.type === failure.type)?.title ?? '旧站数据' }}未清理。</strong>{{ failure.message }}</p>
        </div>
        <div class="dialog-actions">
          <button class="button" type="button" :disabled="saving" @click="selected = null">取消</button>
          <button class="button button-danger" type="button" :disabled="blocked(selected)" @click="cleanup">{{ saving ? '正在清理…' : failures.length ? '重试' : '确认清理' }}</button>
        </div>
      </div>
    </AppDialog>
  </div>
</template>

<style scoped src="./CacheSettings.css"></style>
