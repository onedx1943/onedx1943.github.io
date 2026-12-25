<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { AudioLines, ChevronDown, ChevronRight, Smartphone } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { useVoicePack, voiceSupported } from '../../composables/useVoicePack'
import { isTinyVoice, listeningVoiceLabel, SPEECH_RATE } from '../../services/listeningSettings'
import AppStepSlider from '../common/AppStepSlider.vue'
import ListeningPreview from './ListeningPreview.vue'
import ListeningVoiceMenu from './ListeningVoiceMenu.vue'
import SettingsForm from './SettingsForm.vue'

const props = defineProps<{ compact?: boolean; reader?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const { supported, voices, settings, settingsError, saveSettings, state } = useSpeechPlayer()
const draft = reactive({ ...settings.value })
const menuOpen = ref(false)
const voiceTrigger = ref<HTMLButtonElement>()
const preview = ref<InstanceType<typeof ListeningPreview>>()
const voiceLabel = computed(() => listeningVoiceLabel(draft.voiceURI, voices.value))
const voiceProblem = computed(() => {
  if (isTinyVoice(draft.voiceURI)) return useVoicePack(draft.voiceURI).problem
  if (!supported.value || !voices.value.length) return voiceSupported
    ? '暂未检测到本机中文语音，可在「朗读人声」中下载内置人声。'
    : '暂未检测到本机中文语音，请检查系统语音或更换浏览器。'
  if (draft.voiceURI && !voices.value.some(voice => voice.voiceURI === draft.voiceURI)) return '此人声不可用，请重新选择后保存。'
  return ''
})
const previewProblem = computed(() => state.value === 'playing' || state.value === 'loading'
  ? '请先暂停听书再试听。' : voiceProblem.value)
const numberFields = [
  { key: 'rate', label: '语速', ...SPEECH_RATE },
  { key: 'pitch', label: '音高', min: 0, max: 2, step: 0.1 },
] as const
const feedback = ref('')
const isError = ref(false)
const displayedFeedback = computed(() => feedback.value || settingsError.value)
const feedbackIsError = computed(() => isError.value || (!feedback.value && !!settingsError.value))

onMounted(() => { void useVoicePack(draft.voiceURI).prepare() })
watch(settings, (value, previous) => {
  if (draft.voiceURI === previous.voiceURI) draft.voiceURI = value.voiceURI
  if (draft.rate === previous.rate) draft.rate = value.rate
  if (draft.pitch === previous.pitch) draft.pitch = value.pitch
})
watch([draft, voiceProblem], () => { feedback.value = '' })

function formatValue(value: number) {
  return value.toFixed(1)
}

async function closeVoiceMenu() {
  menuOpen.value = false
  // 内层弹窗卸载后再恢复焦点，避免触屏浏览器把焦点留在外层弹窗上。
  await nextTick()
  voiceTrigger.value?.focus({ preventScroll: true })
}

function save() {
  if (voiceProblem.value) return
  preview.value?.stopPreview()
  const result = saveSettings({ ...draft })
  if (!result.ok) {
    feedback.value = result.error
    isError.value = true
    return
  }
  feedback.value = '已保存'
  isError.value = false
  if (props.compact) emit('saved')
}
</script>

<template>
  <SettingsForm label="听书设置" :hash="reader ? undefined : '#settings-listening'" :compact="compact"
    :disabled="!!voiceProblem" :feedback="displayedFeedback" :error="feedbackIsError"
    @save="save" @cancel="emit('cancel')">
    <template v-if="compact" #heading>
      <header class="listening-heading">
        <button type="button" aria-label="收起听书设置" @click="emit('cancel')"><ChevronDown :size="23" aria-hidden="true" /></button>
        <h2 id="player-panel-heading" tabindex="-1">听书设置</h2>
        <ListeningPreview ref="preview" compact :draft="draft" :problem="previewProblem" />
      </header>
    </template>
    <button ref="voiceTrigger" type="button" class="voice-trigger" aria-haspopup="dialog" :aria-expanded="menuOpen"
      @click="preview?.stopPreview(); menuOpen = true">
      <span class="field-label">朗读人声</span>
      <component :is="isTinyVoice(draft.voiceURI) ? AudioLines : Smartphone" :size="20" aria-hidden="true" />
      <span class="voice-name">{{ voiceLabel }}</span>
      <ChevronRight :size="18" aria-hidden="true" />
    </button>
    <ListeningVoiceMenu v-if="menuOpen" :compact="compact" :current="draft.voiceURI" :current-label="voiceLabel"
      @select="draft.voiceURI = $event" @close="closeVoiceMenu" />
    <p v-if="voiceProblem" class="settings-description" role="status">{{ voiceProblem }}</p>
    <AppStepSlider v-for="field in numberFields" :key="field.key" v-slot="{ value }" class="listening-slider"
      :label="field.label" :min="field.min" :max="field.max" :step="field.step" :tick-step="field.step"
      :label-step="0.5" :model-value="draft[field.key]" :format="formatValue" @commit="draft[field.key] = $event">
      <span class="field-label">{{ field.label }}</span>
      <strong>{{ formatValue(value) }}{{ field.key === 'rate' ? '×' : '' }}</strong>
    </AppStepSlider>
    <p v-if="state === 'playing'" class="settings-description">保存更改后将重读当前片段。</p>
    <template v-if="!compact" #preview>
      <ListeningPreview ref="preview" :draft="draft" :problem="previewProblem" />
    </template>
  </SettingsForm>
</template>

<style scoped src="./ListeningSettings.css"></style>
