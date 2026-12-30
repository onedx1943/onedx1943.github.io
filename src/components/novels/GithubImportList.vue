<script setup lang="ts">
import { ArrowDownToLine, Check, CircleAlert, FileText, LoaderCircle, X } from '@lucide/vue'
import { nextTick, ref } from 'vue'
import { fileSize, type ImportItem } from '../../composables/useGithubNovelImport'
import IconButton from '../common/IconButton.vue'

const props = defineProps<{ files: ImportItem[]; review: boolean }>()
const emit = defineEmits<{ remove: [file: ImportItem] }>()
const list = ref<HTMLUListElement>()
const labels = {
  waiting: '等待下载', downloading: '正在下载', importing: '正在导入', saved: '已加入书架',
  skipped: '同名已跳过', downloadFailed: '下载失败', importFailed: '导入失败',
}

function percentageKnown(file: ImportItem) {
  return file.stage === 'downloading' && file.size > 0 && file.received <= file.size
}

function progress(file: ImportItem) {
  if (file.stage === 'importing' || file.stage === 'saved' || (file.stage === 'importFailed' && file.received)) return 100
  if (!file.size || file.received > file.size) return 0
  return Math.floor(file.received / file.size * 100)
}

function remove(file: ImportItem, index: number) {
  emit('remove', file)
  void nextTick(() => {
    const buttons = list.value?.querySelectorAll('button')
    buttons?.[Math.min(index, buttons.length - 1)]?.focus({ preventScroll: true })
  })
}
</script>

<template>
  <ul ref="list" class="import-list" :class="{ review }" :aria-label="review ? '已选书籍' : '导入进度'">
    <li v-for="(file, index) in props.files" :key="file.apiUrl" :class="[file.stage, { failed: file.error }]">
      <i v-if="!review" class="fill" :style="{ transform: 'scaleX(' + progress(file) / 100 + ')' }" aria-hidden="true"></i>
      <div class="file-row">
        <FileText :size="22" :stroke-width="1.6" aria-hidden="true" />
        <div class="file-copy">
          <strong>{{ file.name }}</strong>
          <small v-if="review">{{ file.directoryLabel }}</small>
          <small v-else-if="file.stage === 'downloading' || file.stage === 'downloadFailed'">
            {{ fileSize(file.received) }}<template v-if="file.size && file.received <= file.size"> / {{ fileSize(file.size) }}</template>
          </small>
          <small v-else>{{ fileSize(file.size) }}</small>
        </div>
        <span v-if="!review || file.error" class="status" :role="file.stage === 'downloading' ? 'progressbar' : 'status'"
          :aria-label="file.stage === 'downloading' ? '下载 ' + file.name : undefined"
          :aria-valuenow="percentageKnown(file) ? progress(file) : undefined">
          <CircleAlert v-if="file.error" :size="16" aria-hidden="true" />
          <Check v-else-if="file.stage === 'saved'" class="success" :size="16" :stroke-width="3" aria-hidden="true" />
          <LoaderCircle v-else-if="file.stage === 'importing'" class="loader" :size="16" aria-hidden="true" />
          <template v-if="percentageKnown(file)">
            <ArrowDownToLine :size="16" aria-hidden="true" /><b>{{ progress(file) }}%</b>
          </template>
          <template v-else>{{ labels[file.stage] }}</template>
        </span>
        <IconButton v-if="review" plain :label="`取消选择 ${file.name}（${file.directoryLabel}）`" @click="remove(file, index)">
          <X :size="17" aria-hidden="true" />
        </IconButton>
      </div>
      <p v-if="review && file.error">{{ file.error }}</p>
    </li>
  </ul>
</template>

<style scoped src="./GithubImportList.css"></style>
