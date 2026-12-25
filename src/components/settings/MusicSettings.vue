<script setup lang="ts">
import { reactive, ref, useId, watch } from 'vue'
import { Check, Volume2, VolumeX } from '@lucide/vue'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { parseContentsUrl } from '../../services/githubContents'
import SettingsForm from './SettingsForm.vue'
import IconButton from '../common/IconButton.vue'
import AppInput from '../common/AppInput.vue'
import AppSlider from '../common/AppSlider.vue'
import AppToast from '../common/AppToast.vue'
import MusicModePicker from '../music/MusicModePicker.vue'
import MusicRateSlider from '../music/MusicRateSlider.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const fieldId = useId()
const { settings, settingsError, saveSettings, muted, toggleMuted } = useMusicPlayer()
const draft = reactive({ ...settings.value })
const feedback = ref('')
const sourceError = ref('')
const toast = ref<InstanceType<typeof AppToast>>()

watch(settings, (value, previous) => {
  if (draft.volume === previous.volume) draft.volume = value.volume
  if (draft.rate === previous.rate) draft.rate = value.rate
  if (draft.mode === previous.mode) draft.mode = value.mode
  if (draft.lyricsApi === previous.lyricsApi) draft.lyricsApi = value.lyricsApi
})

function save() {
  feedback.value = ''
  const result = saveSettings({ ...draft, lyricsApi: draft.lyricsApi.trim() })
  if (!result.ok) {
    try {
      parseContentsUrl(draft.lyricsApi)
      feedback.value = result.error
    } catch (error) {
      sourceError.value = (error as Error).message
    }
    return
  }
  Object.assign(draft, settings.value)
  if (props.compact) emit('saved')
  else toast.value?.show('已保存')
}
</script>

<template>
  <SettingsForm class="music-settings" label="音乐设置" hash="#settings-music" :compact="compact"
    :feedback="feedback || settingsError" error @save="save" @cancel="emit('cancel')">
    <div class="music-volume-row">
      <label class="field-label" :for="`${fieldId}-volume`">音量</label>
      <div class="music-volume-control">
        <IconButton v-if="compact" plain :label="muted ? '取消静音' : '静音'" :aria-pressed="muted" @click="toggleMuted">
          <VolumeX v-if="muted" :size="19" aria-hidden="true" /><Volume2 v-else :size="19" aria-hidden="true" />
        </IconButton>
        <AppSlider :id="`${fieldId}-volume`" v-model="draft.volume" class="music-volume-slider" aria-label="音量" :min="0" :max="100" :step="1" :aria-valuetext="`${draft.volume}%`" />
        <output :for="`${fieldId}-volume`">{{ draft.volume }}%</output>
      </div>
    </div>
    <MusicRateSlider v-model="draft.rate" />
    <div class="music-mode-row">
      <span class="field-label">播放模式</span>
      <MusicModePicker v-model="draft.mode" />
    </div>
    <div class="music-settings-source">
      <label class="field-label" :for="`${fieldId}-lyrics-api`">歌词源</label>
      <AppInput :id="`${fieldId}-lyrics-api`" v-model="draft.lyricsApi" type="url" wrap-url aria-required="true"
        :invalid="!!sourceError" :aria-describedby="`${fieldId}-lyrics-description`" @update:model-value="sourceError = ''" />
      <p :id="`${fieldId}-lyrics-description`" class="settings-description" :role="sourceError ? 'alert' : undefined">
        {{ sourceError || '公开 GitHub 仓库的 Contents API 目录地址，支持 ?ref=分支名。' }}
      </p>
    </div>
    <AppToast v-if="!compact" ref="toast" v-slot="{ message }" class="music-settings-toast">
      <Check :size="17" aria-hidden="true" />{{ message }}
    </AppToast>
  </SettingsForm>
</template>

<style scoped src="./MusicSettings.css"></style>
