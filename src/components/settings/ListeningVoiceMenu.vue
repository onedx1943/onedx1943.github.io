<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, ChevronDown } from '@lucide/vue'
import { useSpeechPlayer } from '../../composables/useSpeechPlayer'
import { removeVoicePack, useVoicePack, voiceRoot } from '../../composables/useVoicePack'
import { isTinyVoice, listeningVoiceLabel, tinyVoices } from '../../services/listeningSettings'
import AppDialog from '../common/AppDialog.vue'
import ReaderPickerDialog from '../novels/ReaderPickerDialog.vue'
import ListeningVoiceOption from './ListeningVoiceOption.vue'

defineProps<{ current: string; currentLabel: string; compact?: boolean }>()
const emit = defineEmits<{ close: []; select: [uri: string] }>()
const { settings, voices, supported, book, clear } = useSpeechPlayer()
const list = ref<HTMLElement>()
const packs = [...new Set(tinyVoices.map(voice => useVoicePack(voice.value)))]
const removable = computed(() => packs.some(pack => pack.state === 'ready' || pack.partial))
const error = computed(() => packs.find(pack => pack.error)?.error)
const pending = ref('')
const target = computed(() => useVoicePack(pending.value))
const removing = computed(() => target.value.state === 'removing')
const usesPack = computed(() => book.value && isTinyVoice(settings.value.voiceURI)
  && useVoicePack(settings.value.voiceURI) === target.value)

function revealSelection() {
  list.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
}

async function deletePack() {
  if (removing.value) return
  if (usesPack.value) clear()
  try { await removeVoicePack(pending.value) }
  catch (cause) { target.value.error = (cause as Error).message }
  pending.value = ''
}
</script>

<template>
  <ReaderPickerDialog v-slot="{ close }" label="朗读人声" class="voice-dialog" :class="{ 'is-compact': compact }"
    @open="revealSelection" @close="emit('close')">
    <section class="voice-panel glass-surface">
      <header class="voice-heading">
        <button type="button" aria-label="收起人声列表" @click="close"><ChevronDown :size="23" aria-hidden="true" /></button>
        <div><h3 tabindex="-1" autofocus>朗读人声</h3><p>当前选择 · {{ currentLabel }}</p></div>
      </header>
      <p v-if="error" class="voice-error" role="alert">{{ error }}</p>
      <div ref="list" class="voice-list">
        <ListeningVoiceOption v-for="voice in tinyVoices" :key="voice.value" :label="voice.label" :uri="voice.value"
          :selected="current === voice.value" @select="emit('select', voice.value); close()" @remove="pending = voice.value" />
        <ListeningVoiceOption uri="" :label="listeningVoiceLabel('', voices)" :selected="!current"
          :disabled="!supported || !voices.length" @select="emit('select', ''); close()" />
        <ListeningVoiceOption v-for="voice in voices" :key="voice.voiceURI" :uri="voice.voiceURI" :label="voice.name"
          :lang="voice.lang" :selected="current === voice.voiceURI" @select="emit('select', voice.voiceURI); close()" />
        <p v-if="removable" class="voice-hint">长按或右键点击内置人声可删除语音包</p>
        <div class="voice-note">
          内置人声由 AI 合成
          <a :href="voiceRoot + 'licenses/NOTICE.md'" target="_blank" rel="noopener">开源许可<ArrowUpRight :size="14" aria-hidden="true" /></a>
        </div>
      </div>
    </section>
    <AppDialog class="delete-voice" :open="!!pending" title="删除语音包" :busy="removing" @close="pending = ''">
      <p>将删除本机的{{ target.trained ? '「芽衣」语音包' : ' TinyVoca 男女声语音包' }}。{{ usesPack ? '当前听书会关闭，续听位置保留。' : '' }}之后可重新下载。</p>
      <div class="voice-confirm">
        <button class="button" type="button" :disabled="removing" @click="pending = ''">取消</button>
        <button class="button" type="button" :disabled="removing" @click="deletePack">确认删除</button>
      </div>
    </AppDialog>
  </ReaderPickerDialog>
</template>

<style scoped src="./ListeningVoiceMenu.css"></style>
