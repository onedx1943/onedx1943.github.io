<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowUp, CheckCircle2, ChevronRight, FileText, Folder, FolderGit2, Upload, X, XCircle } from '@lucide/vue'
import AppInput from '../common/AppInput.vue'
import AppCheckbox from '../common/AppCheckbox.vue'
import AppFileInput from '../common/AppFileInput.vue'
import { DEFAULT_NOVEL_API, downloadGithubNovel, downloadGithubNovelCover, loadGithubNovelDirectory } from '../../services/githubNovels'
import type { GithubNovelDirectory, GithubNovelEntry } from '../../services/githubNovels'
import { decodeNovelText, parseNovelText } from '../../services/novelParser'
import { getNovelCacheRevision, saveNovel } from '../../services/novelStorage'
import { useOffline } from '../../composables/useOffline'

interface ImportResult {
  id: string
  name: string
  ok: boolean
  message: string
}

const emit = defineEmits<{ imported: [id: string]; busy: [value: boolean] }>()
const offline = useOffline()
const mode = ref<'local' | 'github'>('local')
const busy = ref(false)
const activity = ref('')
const error = ref('')
const localFile = ref<File | null>(null)
const sourceInput = ref(DEFAULT_NOVEL_API)
const directory = ref<GithubNovelDirectory | null>(null)
const filter = ref('')
const selectedFiles = ref<(GithubNovelEntry & { directoryLabel: string })[]>([])
const results = ref<ImportResult[]>([])
let controller: AbortController | null = null
let active = true

const visibleEntries = computed(() => directory.value?.entries.filter((entry) => entry.name.toLocaleLowerCase().includes(filter.value.trim().toLocaleLowerCase())) ?? [])
const selected = computed(() => new Set(selectedFiles.value.map((file) => file.apiUrl)))

watch(busy, (value) => emit('busy', value), { flush: 'sync' })
onBeforeUnmount(() => {
  active = false
  controller?.abort()
  emit('busy', false)
})

function errorMessage(value: unknown): string {
  return value instanceof Error ? value.message : '导入失败，请重试。'
}

function switchMode(value: 'local' | 'github') {
  if (busy.value) return
  mode.value = value
  error.value = ''
  results.value = []
}

function selectFile(entry: GithubNovelEntry, checked: boolean) {
  if (busy.value || checked === selected.value.has(entry.apiUrl)) return
  selectedFiles.value = checked
    ? [...selectedFiles.value, { ...entry, directoryLabel: directory.value!.label }]
    : selectedFiles.value.filter((file) => file.apiUrl !== entry.apiUrl)
}

function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement
  chooseLocalFiles(input.files)
  input.value = ''
}

function chooseLocalFiles(files: FileList | null) {
  if (busy.value) return
  localFile.value = null
  error.value = ''
  results.value = []
  if (files && files.length > 1) {
    error.value = '一次只能选择一个 TXT 文件，请重新选择。'
    return
  }
  const file = files?.[0]
  if (file && !/\.txt$/i.test(file.name)) {
    error.value = '请选择 TXT 文件。'
    return
  }
  localFile.value = file ?? null
}

async function importLocal() {
  const file = localFile.value
  if (!file || busy.value) return
  error.value = ''
  results.value = []
  if (!/\.txt$/i.test(file.name)) {
    error.value = '请选择 TXT 文件。'
    return
  }
  busy.value = true
  activity.value = `正在导入 ${file.name}…`
  try {
    const buffer = await file.arrayBuffer()
    if (!active) return
    const chapters = parseNovelText(decodeNovelText(buffer))
    await saveNovel(file.name, { kind: 'local' }, chapters)
    if (!active) return
    results.value = [{ id: file.name, name: file.name, ok: true, message: `已导入，共 ${chapters.length} 章。` }]
    emit('imported', file.name)
    localFile.value = null
  } catch (value) {
    if (active) results.value = [{ id: file.name, name: file.name, ok: false, message: errorMessage(value) }]
  } finally {
    busy.value = false
    activity.value = ''
  }
}

async function loadDirectory(apiUrl: string) {
  if (busy.value) return
  filter.value = ''
  results.value = []
  error.value = ''
  directory.value = null
  busy.value = true
  activity.value = '正在加载 GitHub 目录…'
  controller = new AbortController()
  try {
    const loaded = await loadGithubNovelDirectory(apiUrl, controller.signal)
    if (!active) return
    directory.value = loaded
    sourceInput.value = loaded.apiUrl
  } catch (value) {
    if (active) error.value = errorMessage(value)
  } finally {
    controller = null
    busy.value = false
    activity.value = ''
  }
}

async function importGithub() {
  if (busy.value || !selectedFiles.value.length) return
  const revision = getNovelCacheRevision()
  const files = [...selectedFiles.value]
  error.value = ''
  results.value = []
  busy.value = true
  controller = new AbortController()
  try {
    for (const [index, file] of files.entries()) {
      if (!active) break
      activity.value = `正在导入 ${index + 1}/${files.length}：${file.name}`
      try {
        if (file.size > 100 * 1024 * 1024) throw new Error('GitHub Contents API 不支持超过 100 MB 的文件。')
        const buffer = await downloadGithubNovel(file.apiUrl, controller.signal)
        if (!active) break
        const chapters = parseNovelText(decodeNovelText(buffer))
        const coverUrl = await downloadGithubNovelCover(file.apiUrl, controller.signal)
        if (!active) break
        await saveNovel(file.name, { kind: 'github', apiUrl: file.apiUrl }, chapters, coverUrl, revision)
        if (!active) break
        results.value.push({ id: file.apiUrl, name: file.name, ok: true, message: `已导入，共 ${chapters.length} 章。` })
        selectedFiles.value = selectedFiles.value.filter((entry) => entry.apiUrl !== file.apiUrl)
        emit('imported', file.name)
      } catch (value) {
        if (!active) break
        results.value.push({ id: file.apiUrl, name: file.name, ok: false, message: errorMessage(value) })
      }
    }
  } finally {
    controller = null
    busy.value = false
    activity.value = ''
  }
}

function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
</script>

<template>
  <div class="novel-import" :aria-busy="busy">
    <div class="import-modes" aria-label="导入方式">
      <button type="button" :class="{ selected: mode === 'local' }" :aria-pressed="mode === 'local'" :disabled="busy" @click="switchMode('local')">
        <Upload :size="17" aria-hidden="true" />本地 TXT
      </button>
      <button type="button" :class="{ selected: mode === 'github' }" :aria-pressed="mode === 'github'" :disabled="busy" @click="switchMode('github')">
        <FolderGit2 :size="17" aria-hidden="true" />GitHub 仓库
      </button>
    </div>

    <p class="import-note">仅支持 UTF-8 编码的 TXT。导入完整文件名相同的书籍会覆盖正文，原有进度、书签和听读记录将被清除。未识别到章节的文件不会导入。</p>

    <form v-if="mode === 'local'" class="local-import-form" @submit.prevent="importLocal">
      <AppFileInput id="novel-local-file" label="选择小说文件" accept=".txt,text/plain" dropzone :disabled="busy" :invalid="!!error" @change="chooseFile" @files-dropped="chooseLocalFiles"><span class="local-drop-description">点击选择，或把 TXT 拖到这里</span><small class="local-drop-hint">UTF-8 · .txt</small></AppFileInput>
      <div v-if="localFile" class="selected-local-file"><FileText :size="18" aria-hidden="true" /><div><strong>{{ localFile.name }}</strong><small>{{ fileSize(localFile.size) }}</small></div><button class="button selected-local-remove" type="button" :disabled="busy" :aria-label="`取消选择 ${localFile.name}`" @click="localFile = null"><X :size="16" aria-hidden="true" /></button></div>
      <button type="submit" class="button button-primary" :disabled="busy || !localFile"><Upload :size="16" aria-hidden="true" />导入书架</button>
    </form>

    <div v-else class="github-import">
      <p v-if="offline" class="import-note" role="status">当前处于离线状态。请联网后加载 GitHub 目录或下载书籍，也可以切换到本地 TXT 导入。</p>
      <form @submit.prevent="loadDirectory(sourceInput)">
        <label class="field-label" for="novel-github-source">公开仓库目录地址</label>
        <div class="source-input-row">
          <AppInput id="novel-github-source" v-model="sourceInput" type="url" :disabled="busy" autocomplete="off" :spellcheck="false" aria-describedby="novel-source-help" required />
          <button type="submit" class="button" :disabled="busy">加载目录</button>
        </div>
        <p id="novel-source-help" class="import-help">使用 GitHub Contents API 地址，可加 ?ref=分支名。Token 从设置读取；切换目录后保留已选 TXT，可一次导入。</p>
      </form>

      <div v-if="directory" class="github-directory">
        <div class="directory-heading">
          <button type="button" class="button parent-directory" :disabled="busy || !directory.parentUrl" @click="directory.parentUrl && loadDirectory(directory.parentUrl)"><ArrowUp :size="16" aria-hidden="true" />上级目录</button>
          <span class="directory-path">{{ directory.label }}</span>
        </div>
        <label class="field-label" for="novel-file-filter">筛选当前目录</label>
        <AppInput id="novel-file-filter" v-model="filter" placeholder="输入文件或目录名称" :disabled="busy" type="search" />
        <p v-if="directory.mayBeTruncated" class="import-help">GitHub 每个目录最多返回 1,000 项，当前列表可能不完整。</p>
        <ul v-if="visibleEntries.length" class="github-file-list" aria-label="目录和 TXT 文件">
          <li v-for="entry in visibleEntries" :key="entry.apiUrl">
            <button v-if="entry.kind === 'directory'" type="button" class="github-directory-button" :disabled="busy" @click="loadDirectory(entry.apiUrl)"><Folder :size="18" aria-hidden="true" /><span>{{ entry.name }}</span><ChevronRight :size="16" aria-hidden="true" /></button>
            <AppCheckbox v-else class="github-file-option" :class="{ 'github-file-disabled': busy }" :model-value="selected.has(entry.apiUrl)" :disabled="busy" @update:model-value="selectFile(entry, $event)"><span class="github-file-copy"><FileText :size="17" aria-hidden="true" /><span>{{ entry.name }}</span><small>{{ fileSize(entry.size) }}</small></span></AppCheckbox>
          </li>
        </ul>
        <p v-else class="empty-directory">{{ filter ? '没有匹配的目录或 TXT 文件。' : '当前目录没有可浏览的子目录或 TXT 文件。' }}</p>
      </div>
      <ul v-if="selectedFiles.length" class="github-selected-files" aria-label="已选小说">
        <li v-for="file in selectedFiles" :key="file.apiUrl">
          <div><strong>{{ file.name }}</strong><small>{{ file.directoryLabel }}</small></div>
          <button type="button" class="button" :disabled="busy" :aria-label="`取消选择 ${file.name}（${file.directoryLabel}）`" @click="selectFile(file, false)"><X :size="16" aria-hidden="true" /></button>
        </li>
      </ul>
      <div v-if="directory || selectedFiles.length" class="github-import-actions"><span>已选 {{ selectedFiles.length }} 本</span><button type="button" class="button button-primary" :disabled="busy || !selectedFiles.length" @click="importGithub"><Upload :size="16" aria-hidden="true" />导入所选</button></div>
    </div>

    <p v-if="activity" class="import-activity" role="status">{{ activity }}</p>
    <p v-if="error" class="import-error" role="alert">{{ error }}</p>
    <ul v-if="results.length" class="import-results" aria-label="导入结果" aria-live="polite">
      <li v-for="result in results" :key="result.id" :class="{ 'import-result-error': !result.ok }"><CheckCircle2 v-if="result.ok" :size="18" aria-hidden="true" /><XCircle v-else :size="18" aria-hidden="true" /><div><strong>{{ result.name }}</strong><p>{{ result.message }}</p></div></li>
    </ul>
  </div>
</template>

<style scoped src="./NovelImport.css"></style>
