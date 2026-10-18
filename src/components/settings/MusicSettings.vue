<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import { ArrowUpRight, Music2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import { MUSIC_RATES, type MusicSettings } from '../../services/musicSettings'
import AppInput from '../common/AppInput.vue'
import AppSelect from '../common/AppSelect.vue'
import AppSlider from '../common/AppSlider.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const fieldId = useId()
const { settings, settingsError, saveSettings } = useMusicPlayer()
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
  <section class="music-settings-panel" :class="{ 'is-compact': compact }" :aria-labelledby="compact ? undefined : `${fieldId}-heading`" :aria-label="compact ? '音乐设置' : undefined">
    <div v-if="!compact" class="music-settings-heading-row">
      <Music2 :size="21" aria-hidden="true" />
      <div><h2 :id="`${fieldId}-heading`">音乐设置</h2><p>音量、倍速、播放模式与歌词来源。</p></div>
    </div>
    <form class="music-settings-form" @submit.prevent="save">
      <div class="music-settings-body">
        <div class="music-settings-controls">
          <div>
            <label class="field-label" :for="`${fieldId}-volume`">音量</label>
            <div class="music-volume-control">
              <AppSlider :id="`${fieldId}-volume`" v-model="draft.volume" class="music-volume-slider" aria-label="音量" :min="0" :max="100" :step="1" :aria-valuetext="`${draft.volume}%`" />
              <output :for="`${fieldId}-volume`">{{ draft.volume }}%</output>
            </div>
            <p class="music-settings-description">0–100，0 为静音。</p>
          </div>
          <div>
            <label class="field-label" :for="`${fieldId}-rate`">播放倍速</label>
            <AppSelect :id="`${fieldId}-rate`" v-model="draft.rate" :options="rates" />
          </div>
          <div>
            <label class="field-label" :for="`${fieldId}-mode`">播放模式</label>
            <AppSelect :id="`${fieldId}-mode`" v-model="draft.mode" :options="modes" />
          </div>
        </div>
        <div class="music-settings-source">
          <label class="field-label" :for="`${fieldId}-lyrics-api`">歌词源</label>
          <AppInput :id="`${fieldId}-lyrics-api`" v-model="draft.lyricsApi" type="url" spellcheck="false" required :aria-describedby="`${fieldId}-lyrics-description`" />
          <p :id="`${fieldId}-lyrics-description`" class="music-settings-description">公开 GitHub 仓库的 Contents API 目录地址，支持 ?ref=分支名。</p>
        </div>
        <RouterLink v-if="compact" class="music-settings-link" :to="{ name: 'settings' }" @click="emit('cancel')">前往统一设置 <ArrowUpRight :size="15" aria-hidden="true" /></RouterLink>
      </div>
      <div class="music-settings-footer">
        <div class="music-settings-actions">
          <button v-if="compact" class="button music-settings-cancel" type="button" @click="emit('cancel')">取消</button>
          <button class="button button-primary" type="submit">{{ compact ? '保存设置' : '保存音乐设置' }}</button>
        </div>
        <p v-if="displayedFeedback" class="music-settings-feedback" :class="{ 'music-settings-feedback-error': feedbackIsError }" role="status" aria-live="polite">{{ displayedFeedback }}</p>
      </div>
    </form>
  </section>
</template>

<style scoped src="./MusicSettings.css"></style>
