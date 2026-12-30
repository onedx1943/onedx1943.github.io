<script setup lang="ts">
import { computed } from 'vue'
import { AudioLines, Check, Download, Smartphone } from '@lucide/vue'
import { useOptionPress } from '../../composables/useOptionPress'
import { useVoicePack, voiceSupported } from '../../composables/useVoicePack'
import { isTinyVoice } from '../../services/listeningSettings'

const props = defineProps<{ uri: string; label: string; lang?: string; selected: boolean; disabled?: boolean }>()
const emit = defineEmits<{ select: []; remove: [] }>()
const pack = isTinyVoice(props.uri) ? useVoicePack(props.uri) : null
const ready = computed(() => !pack || pack.state === 'ready')
const unavailable = computed(() => props.disabled || (!!pack && (!voiceSupported || pack.state === 'checking'
  || pack.state === 'removing' || (pack.state === 'empty' && pack.busy))))
const description = computed(() => {
  if (!pack) return props.disabled ? '暂无本机中文语音' : props.lang
  if (!voiceSupported) return '浏览器不支持'
  if (pack.state === 'checking') return '正在检查…'
  if (pack.state === 'removing') return '正在删除…'
  const files = `${pack.count}/${pack.total} 个文件`
  if (pack.state === 'loading') return `正在下载 · ${files}`
  if (pack.state === 'empty') return pack.size + ' MB' + (pack.partial ? ' · ' + files : '')
  return ''
})

function activate() {
  if (ready.value) emit('select')
  else if (pack?.state === 'empty') void pack.prepare(true)
  else if (pack?.state === 'loading') emit('remove')
}

const { press, move, cancelHold, endTouch, click, requestRemove } = useOptionPress(
  () => !!pack && !pack.busy && (ready.value || pack.partial || pack.state === 'loading'),
  activate, () => emit('remove'),
)
</script>

<template>
  <button type="button" class="voice-option" :aria-pressed="selected && ready && !disabled" :disabled="unavailable"
    @click="click" @pointerdown="press" @pointermove="move" @pointerleave="cancelHold" @pointerup="cancelHold"
    @pointercancel="cancelHold" @touchend="endTouch" @contextmenu="requestRemove" @keydown.delete="requestRemove">
    <component :is="pack ? AudioLines : Smartphone" :size="20" :stroke-width="1.75" aria-hidden="true" />
    <span class="voice-info">
      <span class="voice-label"><span>{{ label }}</span><small>{{ pack ? '内置' : '系统' }}</small></span>
      <span v-if="description" class="voice-description" role="status">{{ description }}</span>
    </span>
    <span v-if="ready && !disabled" class="voice-action">
      <template v-if="selected"><Check :size="17" aria-hidden="true" />已选</template>
      <template v-else>使用</template>
    </span>
    <span v-else-if="pack?.state === 'empty' && voiceSupported" class="voice-action download">
      <Download :size="15" aria-hidden="true" />{{ pack.error ? '重试' : '下载' }}
    </span>
    <span v-else-if="pack?.state === 'loading'" class="voice-action">取消</span>
    <span v-if="pack?.state === 'loading'" class="voice-progress" aria-hidden="true">
      <i :style="{ transform: `scaleX(${pack.count / pack.total})` }" />
    </span>
  </button>
</template>

<style scoped src="./ListeningVoiceOption.css"></style>
