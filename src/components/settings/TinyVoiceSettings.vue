<script lang="ts">
// 设置页与播放器侧栏可能同时打开，任一时刻只允许一处试听。
let stopActivePreview: (() => void) | undefined
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowUpRight, Check, CircleCheck, Download, Play, Square, Trash2 } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { useVoicePack, removeVoicePack, voiceRoot, voiceSupported as supported } from '../../composables/useVoicePack'
import { isListeningSettings, isTinyVoice, tinyVoices, type ListeningSettings } from '../../services/listeningSettings'
import { createTinyPlayer } from '../../services/tinyVoice'
import AppDialog from '../common/AppDialog.vue'

const props = defineProps<{ draft: ListeningSettings }>()
const emit = defineEmits<{ select: [uri: string] }>()
const player = useSpeechPlayer()
const pack = computed(() => useVoicePack(props.draft.voiceURI))
const state = computed(() => pack.value.state)
const confirming = ref(false)
const preview = createTinyPlayer()
const sample = ref<'idle' | 'loading' | 'playing'>('idle')
const previewError = ref('')
const reading = computed(() => player.state.value === 'playing' || player.state.value === 'loading')
const valid = computed(() => isListeningSettings(props.draft))
const savedPack = computed(() => isTinyVoice(player.settings.value.voiceURI) && useVoicePack(player.settings.value.voiceURI) === pack.value)
const usesPack = computed(() => savedPack.value && !!player.book.value)

function stopPreview() {
  if (stopActivePreview === stopPreview) stopActivePreview = undefined
  preview.stop()
  sample.value = 'idle'
  previewError.value = ''
}

function listen() {
  if (sample.value !== 'idle') { stopPreview(); return }
  if (reading.value || state.value !== 'ready' || !valid.value) return
  stopActivePreview?.()
  stopActivePreview = stopPreview
  sample.value = 'loading'
  previewError.value = ''
  preview.play([{ text: '南站的钟响了三声，雨停了。' }], 0, { ...props.draft }, {
    allowed: () => !reading.value && state.value === 'ready' && sample.value !== 'idle',
    started: () => { sample.value = 'playing' },
    ended: stopPreview,
    interrupted: stopPreview,
    failed: message => { stopPreview(); previewError.value = message },
  })
}

async function deletePack() {
  const target = pack.value
  if (usesPack.value) player.clear()
  try { await removeVoicePack(props.draft.voiceURI) }
  catch (cause) { target.error = (cause as Error).message }
  confirming.value = false
}

watch([player.state, player.settings, state, () => props.draft.voiceURI, () => props.draft.rate, () => props.draft.pitch],
  stopPreview, { flush: 'sync' })
onMounted(() => {
  void pack.value.prepare()
  window.addEventListener('pagehide', stopPreview)
})
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', stopPreview)
  stopPreview()
})
defineExpose({ stopPreview })
</script>

<template>
  <div class="tiny-voice">
    <div class="tiny-choices" role="group" aria-label="内置人声">
      <button v-for="voice in tinyVoices" :key="voice.value" type="button" :aria-pressed="draft.voiceURI === voice.value"
        :disabled="!supported" @click="emit('select', voice.value)">
        <Check v-if="draft.voiceURI === voice.value" :size="16" aria-hidden="true" />
        {{ voice.label }}
      </button>
    </div>
    <div class="tiny-pack">
      <div class="tiny-status" role="status">
        <template v-if="!supported || state === 'checking'">{{ pack.problem }}</template>
        <template v-else-if="state === 'removing'">正在删除语音包…</template>
        <template v-else-if="state === 'loading'">正在下载 {{ pack.count }}/{{ pack.total }}</template>
        <template v-else-if="state === 'ready'">
          <CircleCheck :size="16" aria-hidden="true" />可离线使用
        </template>
        <template v-else-if="pack.busy">正在处理其他语音包…</template>
        <template v-else>约 {{ pack.size }} MB<span v-if="pack.partial"> · {{ pack.count }}/{{ pack.total }}</span></template>
      </div>
      <button v-if="supported && state === 'empty'" type="button" class="tiny-action" :disabled="pack.busy" @click="pack.prepare(true)">
        <Download :size="16" aria-hidden="true" />{{ pack.error ? '重试下载' : '下载语音包' }}
      </button>
      <button v-if="state === 'ready'" type="button" class="tiny-action" :disabled="reading || !valid" @click="listen">
        <Play v-if="sample === 'idle'" :size="16" aria-hidden="true" />
        <Square v-else :size="14" aria-hidden="true" />
        {{ sample === 'loading' ? '取消试听' : sample === 'playing' ? '停止试听' : '试听' }}
      </button>
      <button v-if="state === 'loading' || state === 'ready' || (state === 'empty' && pack.partial)" class="tiny-remove" :disabled="pack.busy"
        type="button" aria-label="删除语音包" title="删除语音包" @click="stopPreview(); confirming = true">
        <Trash2 :size="17" aria-hidden="true" />
      </button>
    </div>
    <progress v-if="state === 'loading'" :value="pack.count" :max="pack.total" aria-label="语音包下载进度" />
    <p v-if="pack.error || previewError" class="tiny-error" role="alert">{{ pack.error || previewError }}</p>
    <p v-else-if="state === 'ready' && reading" role="status">请先暂停听书再试听。</p>
    <p v-else-if="state === 'ready' && !valid" role="status">请检查语速和音高后再试听。</p>
    <p v-else-if="sample === 'loading'" role="status">正在本机合成试听音频…</p>
    <p v-else-if="state === 'empty' && supported && savedPack" role="status">
      请重新下载语音包，或切换至系统语音并保存。
    </p>
    <div class="tiny-note">
      <span>AI 合成 · 支持离线朗读</span>
      <a :href="voiceRoot + 'licenses/NOTICE.md'" target="_blank" rel="noopener">{{ pack.trained ? '共用组件许可' : '开源许可' }}<ArrowUpRight :size="14" aria-hidden="true" /></a>
    </div>
    <AppDialog v-if="confirming" :open="confirming" title="删除语音包" :busy="state === 'removing'" @close="confirming = false">
      <p>将删除本机的{{ pack.trained ? '「芽衣」语音包' : ' TinyVoca 男女声语音包' }}。{{ usesPack ? '当前听书会关闭，续听位置保留。' : '' }}之后可重新下载。</p>
      <div class="tiny-confirm">
        <button class="button" type="button" :disabled="state === 'removing'" @click="confirming = false">取消</button>
        <button class="button" type="button" :disabled="state === 'removing'" @click="deletePack">确认删除</button>
      </div>
    </AppDialog>
  </div>
</template>

<style scoped src="./TinyVoiceSettings.css"></style>
