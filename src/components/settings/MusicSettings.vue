<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import { Volume2, VolumeX } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { MUSIC_RATES, type MusicSettings } from '../../services/musicSettings'
import SettingsForm from './SettingsForm.vue'
import IconButton from '../common/IconButton.vue'
import AppInput from '../common/AppInput.vue'
import AppSelect from '../common/AppSelect.vue'
import AppSlider from '../common/AppSlider.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const fieldId = useId()
const { settings, settingsError, saveSettings, muted, toggleMuted } = useMusicPlayer()
const draft = reactive({ ...settings.value })
const feedback = ref('')
const isError = ref(false)
const displayedFeedback = computed(() => feedback.value || settingsError.value)
const feedbackIsError = computed(() => isError.value || (!feedback.value && !!settingsError.value))
const rates = MUSIC_RATES.map(rate => ({ value: rate, label: `${rate} 倍` }))
const modes: { value: MusicSettings['mode']; label: string }[] = [
  { value: 'list', label: '列表循环' },
  { value: 'single', label: '单曲循环' },
  { value: 'random', label: '随机播放' },
]

watch(settings, (value, previous) => {
  if (draft.volume === previous.volume) draft.volume = value.volume
  if (draft.rate === previous.rate) draft.rate = value.rate
  if (draft.mode === previous.mode) draft.mode = value.mode
  if (draft.lyricsApi === previous.lyricsApi) draft.lyricsApi = value.lyricsApi
})

function save() {
  const result = saveSettings({ ...draft, lyricsApi: draft.lyricsApi.trim() })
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
  <SettingsForm label="音乐设置" hash="#settings-music" :compact="compact" :feedback="displayedFeedback"
    :error="feedbackIsError" @save="save" @cancel="emit('cancel')">
    <div class="settings-row">
      <label class="field-label" :for="`${fieldId}-volume`">音量</label>
      <div class="music-volume-control">
        <IconButton v-if="compact" plain :label="muted ? '取消静音' : '静音'" :aria-pressed="muted" @click="toggleMuted">
          <VolumeX v-if="muted" :size="19" aria-hidden="true" /><Volume2 v-else :size="19" aria-hidden="true" />
        </IconButton>
        <AppSlider :id="`${fieldId}-volume`" v-model="draft.volume" class="music-volume-slider" aria-label="音量" :min="0" :max="100" :step="1" :aria-valuetext="`${draft.volume}%`" />
        <output :for="`${fieldId}-volume`">{{ draft.volume }}%</output>
      </div>
    </div>
    <div class="settings-row">
      <label class="field-label" :for="`${fieldId}-rate`">播放倍速</label>
      <AppSelect class="settings-choice" :id="`${fieldId}-rate`" v-model="draft.rate" :options="rates" />
    </div>
    <div class="settings-row">
      <label class="field-label" :for="`${fieldId}-mode`">播放模式</label>
      <AppSelect class="settings-choice" :id="`${fieldId}-mode`" v-model="draft.mode" :options="modes" />
    </div>
    <div class="music-settings-source">
      <label class="field-label" :for="`${fieldId}-lyrics-api`">歌词源</label>
      <AppInput :id="`${fieldId}-lyrics-api`" v-model="draft.lyricsApi" type="url" spellcheck="false" required :aria-describedby="`${fieldId}-lyrics-description`" />
      <p :id="`${fieldId}-lyrics-description`" class="settings-description">公开 GitHub 仓库的 Contents API 目录地址，支持 ?ref=分支名。</p>
    </div>
  </SettingsForm>
</template>

<style scoped src="./MusicSettings.css"></style>
