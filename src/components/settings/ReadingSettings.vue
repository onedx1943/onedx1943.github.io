<script setup lang="ts">
import { computed, useId } from 'vue'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { READING_FONT_OPTIONS, READING_FONT_SIZE_OPTIONS, READING_THEMES } from '../../services/readingSettings'
import AppSlider from '../common/AppSlider.vue'

const fieldId = useId()
const { settings, error, initialize, update, reset } = useReadingSettings()
const { closePanel } = usePlayerPanel()
const fontSizes = [...READING_FONT_SIZE_OPTIONS].reverse()
const sizeIndex = computed(() => fontSizes.findIndex(option => option.value === settings.value.font_size))
const fontLabel = computed(() => READING_FONT_OPTIONS.find(option => option.value === settings.value.font_family)?.label)
const themes = computed(() => READING_THEMES.filter(theme => theme.value !== 'legacy-light' || settings.value.bg_color === theme.bg_color))
initialize()
</script>

<template>
  <section class="reading-settings" aria-label="阅读设置">
    <div class="reading-settings-body">
      <div class="reading-settings-preview" :style="{ backgroundColor: settings.bg_color, color: settings.color }">
        <span>预览</span>
        <p :style="{ fontFamily: settings.font_family === 'Noto Serif SC' ? 'var(--font-reading)' : settings.font_family, fontSize: settings.font_size }">夜把海面压成一张深色的纸。灯塔在远处亮着。</p>
        <small>{{ settings.font_size }} · {{ fontLabel }}</small>
      </div>
      <div class="reading-settings-typography">
        <fieldset class="reading-settings-fonts">
          <legend class="field-label">字体</legend>
          <div class="reading-font-options">
            <button v-for="font in READING_FONT_OPTIONS" :key="font.value" type="button" :style="{ fontFamily: font.value }" :aria-pressed="settings.font_family === font.value" @click="update({ font_family: font.value })">{{ font.label }}</button>
          </div>
        </fieldset>
        <div>
          <label class="field-label reading-size-label" :for="`${fieldId}-size`">字号 <output>{{ fontSizes[sizeIndex]?.label }}</output></label>
          <div class="reading-size-control"><span>A</span><AppSlider :id="`${fieldId}-size`" :model-value="sizeIndex" :max="fontSizes.length - 1" :aria-valuetext="fontSizes[sizeIndex]?.label" @update:model-value="update({ font_size: fontSizes[$event]!.value })" /><span>A</span></div>
          <div class="reading-size-range"><span>{{ fontSizes[0]?.value }}</span><span>{{ fontSizes[fontSizes.length - 1]?.value }}</span></div>
        </div>
      </div>
      <fieldset class="reading-settings-themes">
        <legend class="field-label">配色</legend>
        <div class="reading-theme-options">
          <button v-for="theme in themes" :key="theme.value" class="reading-theme" :class="{ 'is-selected': settings.bg_color === theme.bg_color && settings.color === theme.color }" type="button" :aria-pressed="settings.bg_color === theme.bg_color && settings.color === theme.color" @click="update({ bg_color: theme.bg_color, color: theme.color })">
            <span class="reading-theme-preview" :style="{ backgroundColor: theme.bg_color, color: theme.color }" aria-hidden="true">
              <span class="reading-theme-sample">Aa</span>
              <span class="reading-theme-line" />
              <span class="reading-theme-line" />
            </span>
            <span class="reading-theme-label">{{ theme.label }}</span>
          </button>
        </div>
      </fieldset>
    </div>
    <div class="reading-settings-footer">
      <button class="reading-settings-reset" type="button" @click="reset">恢复默认</button>
      <button class="button button-primary" type="button" @click="closePanel">完成</button>
      <p v-if="error" class="reading-settings-error" role="status" aria-live="polite">{{ error }}</p>
    </div>
  </section>
</template>

<style scoped src="./ReadingSettings.css"></style>
