<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { useVoicePack } from '../../composables/useVoicePack'
import { isTinyVoice, tinyVoices, type ListeningSettings } from '../../services/listeningSettings'
import AppSegments from '../common/AppSegments.vue'
import AppSelect from '../common/AppSelect.vue'
import AppNumberInput from '../common/AppNumberInput.vue'
import SettingsForm from './SettingsForm.vue'
import TinyVoiceSettings from './TinyVoiceSettings.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const fieldId = useId()
const { supported, voices, settings, settingsError, saveSettings, state } = useSpeechPlayer()
const pack = useVoicePack()
const tiny = ref(isTinyVoice(settings.value.voiceURI))
const voicePanel = ref<InstanceType<typeof TinyVoiceSettings>>()
// 两套草稿分别保留，切换人声来源时不把系统语速限制到内置范围。
function createDraft(value: ListeningSettings, builtin: boolean) {
  const voiceURI = isTinyVoice(value.voiceURI) === builtin ? value.voiceURI : builtin ? tinyVoices[0].value : ''
  return { voiceURI, rate: builtin ? Math.min(1.5, Math.max(.7, value.rate)) : value.rate, pitch: value.pitch }
}
const systemDraft = reactive(createDraft(settings.value, false))
const tinyDraft = reactive(createDraft(settings.value, true))
const draft = computed(() => tiny.value ? tinyDraft : systemDraft)
const canSave = computed(() => tiny.value ? pack.state.value === 'ready' : supported.value)
const numberFields = computed(() => [
  { key: 'rate', label: '语速', min: tiny.value ? 0.7 : 0.1, max: tiny.value ? 1.5 : 10 },
  { key: 'pitch', label: '音高', min: 0, max: 2 },
] as const)
const feedback = ref('')
const isError = ref(false)
const unavailableVoice = computed(() => (
  systemDraft.voiceURI !== '' && !voices.value.some((voice) => voice.voiceURI === systemDraft.voiceURI)
))
const voiceOptions = computed(() => [
  { value: '', label: '自动选择中文人声' },
  ...(unavailableVoice.value ? [{ value: systemDraft.voiceURI, label: '已保存的人声（当前不可用）', disabled: true }] : []),
  ...voices.value.map(voice => ({ value: voice.voiceURI, label: `${voice.name} · ${voice.lang}` })),
])
const displayedFeedback = computed(() => feedback.value || settingsError.value)
const feedbackIsError = computed(() => isError.value || (!feedback.value && !!settingsError.value))

watch(settings, (value, previous) => {
  if (draft.value.voiceURI === previous.voiceURI) tiny.value = isTinyVoice(value.voiceURI)
  for (const target of [systemDraft, tinyDraft]) {
    const builtin = target === tinyDraft
    const before = createDraft(previous, builtin)
    const after = createDraft(value, builtin)
    if (target.voiceURI === before.voiceURI) target.voiceURI = after.voiceURI
    if (target.rate === before.rate) target.rate = after.rate
    if (target.pitch === before.pitch) target.pitch = after.pitch
  }
})
watch([draft, () => tiny.value && pack.state.value], () => { feedback.value = '' }, { deep: true })

function save() {
  if (!canSave.value) return
  voicePanel.value?.stopPreview()
  const result = saveSettings({ ...draft.value })
  if (!result.ok) {
    feedback.value = result.error
    isError.value = true
    return
  }

  Object.assign(draft.value, settings.value)
  feedback.value = '已保存'
  isError.value = false
  if (props.compact) emit('saved')
}
</script>

<template>
  <SettingsForm label="听书设置" hash="#settings-listening" :compact="compact"
    :disabled="!canSave" :feedback="displayedFeedback" :error="feedbackIsError"
    @save="save" @cancel="emit('cancel')">
    <AppSegments class="listening-source" label="人声来源" :index="tiny ? 1 : 0" :count="2">
      <button type="button" :aria-pressed="!tiny" @click="tiny = false">系统语音</button>
      <button type="button" :aria-pressed="tiny" @click="tiny = true">内置 TinyVoca</button>
    </AppSegments>
    <p v-if="!tiny && (!supported || !voices.length)" class="settings-description" role="status">
      {{ supported ? '暂未检测到本机中文语音。' : '当前浏览器不支持系统语音。' }}
      {{ pack.supported ? '可切换至内置 TinyVoca，下载普通话语音包。' : '请检查系统语音或更换浏览器。' }}
    </p>

    <TinyVoiceSettings v-if="tiny" ref="voicePanel" :draft="tinyDraft" @select="tinyDraft.voiceURI = $event" />
    <div v-else class="settings-row">
      <label class="field-label" :for="`${fieldId}-voice`">朗读人声</label>
      <AppSelect
        :id="`${fieldId}-voice`"
        v-model="systemDraft.voiceURI"
        class="settings-choice"
        :options="voiceOptions"
        :disabled="!supported"
        :aria-describedby="unavailableVoice ? `${fieldId}-voice-description` : undefined"
      />
      <p v-if="unavailableVoice" :id="`${fieldId}-voice-description`" class="settings-description">
        此人声不可用，请重新选择后保存。
      </p>
    </div>

    <div v-for="field in numberFields" :key="field.key" class="settings-row">
      <label class="field-label" :for="`${fieldId}-${field.key}`">{{ field.label }}</label>
      <div class="listening-number-row" role="group" :aria-label="field.label">
        <AppNumberInput
          :id="`${fieldId}-${field.key}`"
          v-model="draft[field.key]"
          :min="field.min"
          :max="field.max"
          :step="0.1"
          required
          :disabled="tiny ? !pack.supported : !supported"
          :aria-describedby="`${fieldId}-${field.key}-description`"
        />
        <span :id="`${fieldId}-${field.key}-description`" class="listening-range">范围 {{ field.min }}–{{ field.max }}</span>
      </div>
    </div>
    <p v-if="state === 'playing'" class="settings-description">保存更改后将重读当前片段。</p>
  </SettingsForm>
</template>

<style scoped src="./ListeningSettings.css"></style>
