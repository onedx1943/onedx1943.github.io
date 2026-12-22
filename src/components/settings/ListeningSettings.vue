<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import { ArrowUpRight, AudioLines, Smartphone } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { useVoicePack } from '../../composables/useVoicePack'
import { isTinyVoice, tinyVoices, type ListeningSettings } from '../../services/listeningSettings'
import AppSelect from '../common/AppSelect.vue'
import AppNumberInput from '../common/AppNumberInput.vue'
import TinyVoiceSettings from './TinyVoiceSettings.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const fieldId = useId()
const { supported, voices, settings, settingsError, saveSettings } = useSpeechPlayer()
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
const rateRange = computed(() => tiny.value ? '0.7–1.5' : '0.1–10')
const feedback = ref('')
const isError = ref(false)
const unavailableVoice = computed(() => (
  systemDraft.voiceURI !== '' && !voices.value.some((voice) => voice.voiceURI === systemDraft.voiceURI)
))
const voiceOptions = computed(() => [
  { value: '', label: '首个可用的本机中文语音' },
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
  <section class="listening-panel" :class="{ 'is-compact': compact }" :aria-labelledby="compact ? undefined : `${fieldId}-heading`" :aria-label="compact ? '听书设置' : undefined">
    <div v-if="!compact" class="listening-heading-row">
      <div class="listening-heading-icon"><AudioLines :size="19" aria-hidden="true" /></div>
      <div class="listening-heading-copy">
        <h2 :id="`${fieldId}-heading`">听书设置</h2>
        <p>选择人声、语速和音高。</p>
      </div>
    </div>

    <form class="listening-form" @submit.prevent="save">
      <div class="listening-form-body" :class="{ 'using-tiny': tiny }">
        <div class="listening-source" role="group" aria-label="人声来源">
          <button type="button" :aria-pressed="!tiny" @click="tiny = false">
            <Smartphone :size="16" aria-hidden="true" />系统语音
          </button>
          <button type="button" :aria-pressed="tiny" @click="tiny = true">
            <AudioLines :size="16" aria-hidden="true" />内置 TinyVoca
          </button>
        </div>
        <p v-if="!tiny && (!supported || !voices.length)" class="listening-availability" role="status">
          {{ supported ? '暂未检测到本机中文语音。' : '当前浏览器不支持系统语音。' }}
          {{ pack.supported ? '可切换至内置 TinyVoca，下载普通话语音包。' : '请检查系统语音设置或更换浏览器。' }}
        </p>

        <TinyVoiceSettings v-if="tiny" ref="voicePanel" :draft="tinyDraft" @select="tinyDraft.voiceURI = $event" />
        <div v-else class="listening-voice-field">
          <label class="field-label" :for="`${fieldId}-voice`">朗读人声</label>
          <AppSelect
            :id="`${fieldId}-voice`"
            v-model="systemDraft.voiceURI"
            :options="voiceOptions"
            :disabled="!supported"
            :aria-describedby="unavailableVoice ? `${fieldId}-voice-description` : undefined"
          />
          <p v-if="unavailableVoice" :id="`${fieldId}-voice-description`" class="listening-description">
            已保存的人声在此浏览器中不可用，请重新选择后保存。
          </p>
        </div>

        <div class="listening-number-fields">
          <div>
            <label class="field-label" :for="`${fieldId}-rate`">语速</label>
            <div class="listening-number-row">
              <AppNumberInput
                :id="`${fieldId}-rate`"
                v-model="draft.rate"
                class="listening-number-control"
                :min="tiny ? 0.7 : 0.1"
                :max="tiny ? 1.5 : 10"
                :step="0.1"
                required
                :disabled="tiny ? !pack.supported : !supported"
                :aria-describedby="`${fieldId}-rate-description`"
              />
              <p :id="`${fieldId}-rate-description`" class="listening-description">{{ compact ? rateRange : `范围 ${rateRange}，正常语速为 1。` }}</p>
            </div>
          </div>
          <div>
            <label class="field-label" :for="`${fieldId}-pitch`">音高</label>
            <div class="listening-number-row">
              <AppNumberInput
                :id="`${fieldId}-pitch`"
                v-model="draft.pitch"
                class="listening-number-control"
                :min="0"
                :max="2"
                :step="0.1"
                required
                :disabled="tiny ? !pack.supported : !supported"
                :aria-describedby="`${fieldId}-pitch-description`"
              />
              <p :id="`${fieldId}-pitch-description`" class="listening-description">{{ compact ? '0–2' : '范围 0–2，正常音高为 1。' }}</p>
            </div>
          </div>
        </div>

        <p class="listening-description listening-save-description">播放中保存后，将重读当前片段。</p>
        <RouterLink v-if="compact" class="listening-settings-link" :to="{ name: 'settings' }" @click="emit('cancel')">前往统一设置 <ArrowUpRight :size="15" aria-hidden="true" /></RouterLink>
      </div>
      <div class="listening-form-footer">
        <div class="listening-actions">
          <button v-if="compact" class="button listening-cancel" type="button" @click="emit('cancel')">取消</button>
          <button class="button button-primary" type="submit" :disabled="!canSave">{{ compact ? '保存设置' : '保存听书设置' }}</button>
        </div>
        <p
          v-if="displayedFeedback"
          class="listening-feedback"
          :class="{ 'listening-feedback-error': feedbackIsError }"
          role="status"
          aria-live="polite"
        >{{ displayedFeedback }}</p>
      </div>
    </form>
  </section>
</template>

<style scoped src="./ListeningSettings.css"></style>
