<script lang="ts">
// 设置页与播放器侧栏可能同时打开，任一时刻只允许一处试听。
let stopActivePreview: (() => void) | undefined
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Square, Volume2 } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { isTinyVoice, type ListeningSettings } from '../../services/listeningSettings'
import { createTinyPlayer } from '../../services/tinyVoice'
import AppToast from '../common/AppToast.vue'

const props = defineProps<{ draft: ListeningSettings; problem: string; compact?: boolean }>()
const player = useSpeechPlayer()
const toast = ref<InstanceType<typeof AppToast>>()
const preview = createTinyPlayer()
const sample = ref<'idle' | 'loading' | 'playing'>('idle')
const text = '南站的钟响了三声，雨停了。'
let stopSystem: (() => void) | undefined

function stopPreview() {
  toast.value?.hide()
  if (stopActivePreview !== stopPreview) return
  stopActivePreview = undefined
  stopSystem?.()
  stopSystem = undefined
  preview.stop()
  sample.value = 'idle'
}

function finish(error?: string) {
  stopSystem = undefined
  stopPreview()
  if (error) toast.value?.show(error)
}

function started() {
  if (sample.value !== 'playing') toast.value?.show('正在试听…')
  sample.value = 'playing'
}

function listen() {
  if (sample.value !== 'idle') { stopPreview(); return }
  if (props.problem) { toast.value?.show(props.problem); return }
  stopActivePreview?.()
  stopActivePreview = stopPreview
  if (!isTinyVoice(props.draft.voiceURI)) {
    started()
    stopSystem = player.previewSystemVoice(text, props.draft, finish)
    if (!stopSystem) stopPreview()
    return
  }
  sample.value = 'loading'
  toast.value?.show('正在本机合成试听音频…')
  preview.play([{ text }], 0, { ...props.draft }, {
    allowed: () => !props.problem && sample.value !== 'idle',
    started,
    ended: stopPreview,
    interrupted: stopPreview,
    failed: finish,
  })
}

watch([player.state, player.settings, () => props.problem, props.draft], stopPreview, { flush: 'sync' })
onMounted(() => window.addEventListener('pagehide', stopPreview))
onBeforeUnmount(() => {
  window.removeEventListener('pagehide', stopPreview)
  stopPreview()
})
defineExpose({ stopPreview })
</script>

<template>
  <button type="button" class="button listen-preview icon-swap" :class="{ 'is-small': compact }"
    :aria-label="sample === 'loading' ? '取消试听' : sample === 'playing' ? '停止试听' : '试听'" @click="listen">
    <Volume2 v-if="sample === 'idle'" :size="compact ? 16 : 18" aria-hidden="true" />
    <Square v-else :size="14" aria-hidden="true" />
    {{ sample === 'loading' ? '取消' : sample === 'playing' ? '停止' : '试听' }}
  </button>
  <AppToast ref="toast" />
</template>

<style scoped src="./ListeningPreview.css"></style>
