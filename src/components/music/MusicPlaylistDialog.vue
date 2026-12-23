<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import AppDialog from '../common/AppDialog.vue'
import AppInput from '../common/AppInput.vue'
import { useMusicLibrary } from '../../composables/useMusicLibrary'

const props = defineProps<{ open: boolean; kind: 'local' | 'github' }>()
const emit = defineEmits<{ close: [] }>()
const library = useMusicLibrary()
const name = ref('')
const apiUrl = ref('')
const saving = ref(false)
const error = ref('')
const fieldId = useId()

watch(() => props.open, (open) => {
  if (open) { name.value = ''; apiUrl.value = ''; error.value = '' }
})

async function submit() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    if (await library.createPlaylist(name.value, props.kind, apiUrl.value)) {
      if (props.kind === 'github') library.selectPlaylist(library.selectedId.value)
      emit('close')
    } else error.value = library.error.value || '无法保存歌单，请重试。'
  } finally { saving.value = false }
}
</script>

<template>
  <AppDialog :open="open" :title="kind === 'local' ? '创建歌单' : '收藏 GitHub 歌单'" :busy="saving" @close="$emit('close')">
    <form class="playlist-form" @submit.prevent="submit">
      <div><label class="field-label" :for="`${fieldId}-name`">歌单名称</label><AppInput :id="`${fieldId}-name`" v-model="name" autocomplete="off" required :disabled="saving" :aria-describedby="`${fieldId}-rule`" /><p :id="`${fieldId}-rule`" class="playlist-form-hint">支持中文、字母、数字、下划线和短横线。</p></div>
      <div v-if="kind === 'github'"><label class="field-label" :for="`${fieldId}-url`">GitHub Contents API 地址</label><AppInput :id="`${fieldId}-url`" v-model="apiUrl" type="url" placeholder="https://api.github.com/repos/用户名/仓库/contents/目录" required :disabled="saving" /><p class="playlist-form-hint">从公开仓库同步歌曲。访问 Token 在设置页管理。</p></div>
      <p v-if="error" class="playlist-form-error" role="alert">{{ error }}</p>
      <div class="playlist-form-actions"><button type="button" class="button button-secondary" :disabled="saving" @click="$emit('close')">取消</button><button type="submit" class="button button-primary" :disabled="saving">{{ saving ? '正在保存…' : kind === 'local' ? '创建歌单' : '收藏歌单' }}</button></div>
    </form>
  </AppDialog>
</template>

<style scoped src="./MusicPlaylistDialog.css"></style>
