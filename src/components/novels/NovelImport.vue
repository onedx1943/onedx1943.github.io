<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { ArrowLeftRight, ChevronLeft, ChevronRight, ChevronUp, FileText, Folder, X } from '@lucide/vue'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import AppCheckbox from '../common/AppCheckbox.vue'
import AppInput from '../common/AppInput.vue'
import IconButton from '../common/IconButton.vue'
import GithubImportList from './GithubImportList.vue'
import GithubMark from './GithubMark.vue'
import { fileSize, useGithubNovelImport, type ImportItem } from '../../composables/useGithubNovelImport'
import { useOffline } from '../../composables/useOffline'
import { contentsUrl, parseContentsUrl } from '../../services/githubContents'
import type { NovelBook } from '../../types/novel'

const emit = defineEmits<{ imported: [book: NovelBook]; busy: [value: boolean]; close: [] }>()
const { directory, address, loading, loadError, load, selection, select, queue, importing, run } =
  useGithubNovelImport(book => emit('imported', book))
const offline = useOffline()
const pane = ref<'directory' | 'source' | 'review' | 'progress'>('directory')
const heading = ref<HTMLElement>()
const changeButton = ref<HTMLButtonElement>()
const selectedButton = ref<HTMLButtonElement>()
const filter = ref('')
const selected = computed(() => new Set(selection.value.map(file => file.apiUrl)))
const entries = computed(() => {
  const query = filter.value.trim().toLocaleLowerCase()
  return directory.value?.entries.filter(item => item.name.toLocaleLowerCase().includes(query)) ?? []
})
const path = computed(() => {
  if (!directory.value) return []
  const location = parseContentsUrl(directory.value.apiUrl)
  const root = location.owner + '/' + location.repo + (location.ref ? '（' + location.ref + '）' : '')
  return [root, ...location.path].map((label, i) => ({
    label, url: contentsUrl({ ...location, path: location.path.slice(0, i) }),
  }))
})
const title = computed(() => {
  if (pane.value === 'source') return '更换仓库'
  if (pane.value === 'review') return `已选书籍（${selection.value.length}）`
  return '从 GitHub 导入'
})

function show(next: typeof pane.value, focusVisible?: boolean) {
  const previous = pane.value
  pane.value = next
  void nextTick(() => {
    let target = heading.value
    if (next === 'directory' && previous === 'source') target = changeButton.value
    if (next === 'directory' && previous === 'review' && selection.value.length) target = selectedButton.value
    const options = { preventScroll: true, focusVisible }
    target?.focus(options)
  })
}

function back(event?: Event) {
  if (loading.value) return
  if (directory.value) {
    address.value = directory.value.apiUrl
    loadError.value = ''
  }
  // WebKit 轻触进入子面板后，用 Esc 返回时仍可能沿用触摸的焦点样式。
  show('directory', event instanceof KeyboardEvent ? true : undefined)
}

function escape(event: KeyboardEvent) {
  if (pane.value !== 'source' && pane.value !== 'review') return
  event.preventDefault()
  back(event)
}

async function browse(url: string) {
  heading.value?.focus({ preventScroll: true })
  if (await load(url)) {
    filter.value = ''
    if (pane.value === 'source') pane.value = 'directory'
  }
}

function remove(file: ImportItem) {
  select(file, false)
  if (!selection.value.length) back()
}

async function start() {
  show('progress')
  emit('busy', true)
  try {
    await run()
  } finally {
    emit('busy', false)
  }
}

onMounted(() => { void load(address.value) })
</script>

<template>
  <section class="novel-import" :class="pane" @keydown.esc="escape">
    <header class="import-head">
      <GithubMark v-if="pane !== 'review'" />
      <h2 ref="heading" tabindex="-1" autofocus>{{ title }}</h2>
      <IconButton v-if="!importing" plain label="关闭弹窗" @click="emit('close')"><X :size="18" aria-hidden="true" /></IconButton>
    </header>

    <template v-if="pane === 'directory'">
      <div class="directory-path">
        <nav aria-label="仓库目录">
          <template v-for="(part, i) in path" :key="part.url">
            <ChevronRight v-if="i" :size="15" aria-hidden="true" />
            <button v-if="i < path.length - 1" class="quiet" :disabled="loading" @click="browse(part.url)">{{ part.label }}</button>
            <strong v-else>{{ part.label }}</strong>
          </template>
        </nav>
        <button ref="changeButton" class="quiet change-source" :disabled="loading" @click="show('source')">
          <ArrowLeftRight :size="15" aria-hidden="true" />更换
        </button>
      </div>
      <p v-if="offline" class="note" role="status">当前离线，请联网后加载目录或下载书籍。</p>
      <p v-if="loading" class="empty" role="status">正在加载 GitHub 目录…</p>
      <div v-else-if="loadError" class="load-error">
        <p role="alert">{{ loadError }}</p>
        <button v-if="directory" class="button" @click="back">返回目录</button>
        <button class="button" @click="browse(address)">重试</button>
      </div>
      <template v-else-if="directory">
        <AppInput v-model="filter" type="search" class="filter" aria-label="搜索当前目录" placeholder="搜索当前目录" />
        <p v-if="directory.mayBeTruncated" class="note">当前目录最多显示 1,000 项，列表可能不完整。</p>
        <ul v-if="entries.length" class="entries" aria-label="目录和 TXT 文件">
          <li v-for="entry in entries" :key="entry.apiUrl">
            <button v-if="entry.kind === 'directory'" class="folder quiet" @click="browse(entry.apiUrl)">
              <Folder :size="22" :stroke-width="1.55" aria-hidden="true" /><span>{{ entry.name }}</span>
              <ChevronRight :size="18" aria-hidden="true" />
            </button>
            <AppCheckbox v-else class="file" :model-value="selected.has(entry.apiUrl)" @update:model-value="select(entry, $event)">
              <FileText :size="22" :stroke-width="1.55" aria-hidden="true" />
              <span>{{ entry.name }}</span><small>{{ fileSize(entry.size) }}</small>
            </AppCheckbox>
          </li>
        </ul>
        <p v-else class="empty" role="status">{{ filter ? '没有匹配的目录或 TXT 文件。' : '当前目录没有子目录或 TXT 文件。' }}</p>
      </template>
    </template>

    <form v-else-if="pane === 'source'" id="github-novel-source" @submit.prevent="browse(address)">
      <label class="field-label" for="novel-api">公开仓库目录地址</label>
      <textarea id="novel-api" v-model.trim="address" rows="2" required autocomplete="off" autocapitalize="none"
        :spellcheck="false" :disabled="loading" aria-describedby="source-help" @keydown.enter.prevent="browse(address)"></textarea>
      <p id="source-help" class="note">请输入 GitHub Contents API 地址。如需指定分支，请在地址后加上 ?ref=分支名。</p>
      <p v-if="loadError" class="source-error" role="alert">{{ loadError }}</p>
    </form>

    <GithubImportList v-else :key="pane" :review="pane === 'review'" :files="pane === 'review' ? selection : queue" @remove="remove" />

    <footer v-if="pane === 'source'">
      <button class="quiet" :disabled="loading" @click="back"><ChevronLeft :size="17" aria-hidden="true" />返回目录</button>
      <button class="button button-primary" type="submit" form="github-novel-source" :disabled="loading">{{ loading ? '加载中…' : '加载目录' }}</button>
    </footer>
    <footer v-else-if="pane === 'progress' && !importing">
      <button class="quiet" @click="back"><ChevronLeft :size="17" aria-hidden="true" />返回目录</button>
      <button v-if="selection.length" class="button button-primary" @click="show('review')">核对已选书籍</button>
      <button v-else class="button button-primary" @click="emit('close')">完成</button>
    </footer>
    <footer v-else-if="pane === 'review' || (pane === 'directory' && (directory || selection.length))">
      <button v-if="pane === 'review'" class="quiet" @click="back"><ChevronLeft :size="17" aria-hidden="true" />返回目录</button>
      <button v-else ref="selectedButton" class="quiet" :disabled="!selection.length || loading" @click="show('review')">
        已选 <b><AppAnimatedNumber :value="selection.length" /></b> 本 <ChevronUp :size="16" aria-hidden="true" />
      </button>
      <button class="button button-primary" :disabled="!selection.length || loading" @click="start">
        {{ pane === 'review' && selection.every(file => file.error) ? '重新导入' : '加入书架' }}
      </button>
    </footer>
  </section>
</template>

<style scoped src="./NovelImport.css"></style>
