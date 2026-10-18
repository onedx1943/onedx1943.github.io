<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import { ArrowUpRight, AudioLines } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import AppSelect from '../common/AppSelect.vue'
import AppNumberInput from '../common/AppNumberInput.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const fieldId = useId()
const { supported, voices, settings, settingsError, saveSettings } = useSpeechPlayer()
const draft = reactive({ ...settings.value })
const feedback = ref('')
const isError = ref(false)
const unavailableVoice = computed(() => (
  draft.voiceURI !== '' && !voices.value.some((voice) => voice.voiceURI === draft.voiceURI)
))
const voiceOptions = computed(() => [
  { value: '', label: '首个可用的本机中文语音' },
  ...(unavailableVoice.value ? [{ value: draft.voiceURI, label: '已保存的人声（当前不可用）', disabled: true }] : []),
  ...voices.value.map(voice => ({ value: voice.voiceURI, label: `${voice.name} · ${voice.lang}` })),
])
const displayedFeedback = computed(() => feedback.value || settingsError.value)
const feedbackIsError = computed(() => isError.value || (!feedback.value && !!settingsError.value))

watch(settings, (value, previous) => {
  if (draft.voiceURI === previous.voiceURI) draft.voiceURI = value.voiceURI
  if (draft.rate === previous.rate) draft.rate = value.rate
  if (draft.pitch === previous.pitch) draft.pitch = value.pitch
})

function save() {
  const result = saveSettings({ ...draft })
  if (!result.ok) {
    feedback.value = result.error
    isError.value = true
    return
  }

  Object.assign(draft, settings.value)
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
      <div class="listening-form-body">
        <p v-if="!supported" class="listening-availability" role="status">
          当前浏览器不支持语音朗读，请使用支持此功能的 PC 浏览器。
        </p>
        <p v-else-if="!voices.length" class="listening-availability" role="status">
          暂未检测到本机中文语音。请检查系统是否已安装中文语音，以及浏览器是否可用。
        </p>

        <div class="listening-voice-field">
          <label class="field-label" :for="`${fieldId}-voice`">朗读人声</label>
          <AppSelect
            :id="`${fieldId}-voice`"
            v-model="draft.voiceURI"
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
                :min="0.1"
                :max="10"
                :step="0.1"
                required
                :disabled="!supported"
                :aria-describedby="`${fieldId}-rate-description`"
              />
              <p :id="`${fieldId}-rate-description`" class="listening-description">{{ compact ? '0.1–10' : '范围 0.1–10，正常语速为 1。' }}</p>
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
                :disabled="!supported"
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
          <button class="button button-primary" type="submit" :disabled="!supported">{{ compact ? '保存设置' : '保存听书设置' }}</button>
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
