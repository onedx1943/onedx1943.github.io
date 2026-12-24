<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { Check, ChevronRight } from '@lucide/vue'
import { useReadingSettings } from '../../composables/useReadingSettings'
import { usePlayerPanel } from '../../composables/usePlayerPanel'
import { useReadingFonts } from '../../composables/useReadingFonts'
import { findReadingFont, SYSTEM_FONT } from '../../services/readingFonts'
import ReadingFontMenu from './ReadingFontMenu.vue'
import { READING_ANIMATIONS, READING_FONT_SIZE_OPTIONS, READING_SPACING, READING_THEMES } from '../../services/readingSettings'
import AppSegments from '../common/AppSegments.vue'
import AppSlider from '../common/AppSlider.vue'

const props = defineProps<{ compact?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const fieldId = useId()
const { settings, error, initialize, update, reset } = useReadingSettings()
const { closePanel } = usePlayerPanel()
const fontSizes = [...READING_FONT_SIZE_OPTIONS].reverse()
const sizeIndex = computed(() => fontSizes.findIndex(option => option.value === settings.value.font_size))
const { family, customFonts, cancelSelection, initialize: initializeFonts } = useReadingFonts()
const fontMenu = ref(false)
const fontLabel = computed(() => {
  const value = settings.value.font_family
  return findReadingFont(value)?.label ?? customFonts.value.find(font => font.value === value)?.label ?? SYSTEM_FONT.label
})
const tabs = ['排版', '间距', '翻页'] as const
const activeTab = ref<typeof tabs[number]>('排版')
const panels = computed(() => props.compact ? tabs : tabs.slice(0, 1))
const lineSpacing = READING_SPACING.slice(0, 1)
const modes = { paged: '左右翻页', scroll: '上下滚动' }
const modeKeys = Object.keys(modes)
const animationKeys = Object.keys(READING_ANIMATIONS)
const previewStyle = computed(() => ({
  backgroundColor: settings.value.bg_color,
  color: settings.value.color,
  paddingInline: settings.value.page_margin + 'px',
  '--sample-font': family.value,
  '--sample-size': settings.value.font_size,
  '--sample-letter': settings.value.letter_spacing + 'em',
  '--sample-paragraph': settings.value.paragraph_spacing + 'em',
  '--sample-line': settings.value.line_height,
}))
initialize()
void initializeFonts()
</script>

<template>
  <section class="reading-settings" :class="{ 'is-compact': compact }" aria-label="阅读设置">
    <header v-if="compact" class="reading-settings-heading">
      <AppSegments class="reading-tabs" label="阅读设置分类" :count="tabs.length" :index="tabs.indexOf(activeTab)">
        <button v-for="tab in tabs" :key="tab" type="button" :aria-pressed="activeTab === tab" @click="activeTab = tab">{{ tab }}</button>
      </AppSegments>
      <button class="reading-done" type="button" @click="emit('done')">完成</button>
    </header>
    <div v-for="tab in panels" :key="tab" class="reading-settings-body" :inert="tab !== activeTab">
      <div v-if="!compact" class="reading-settings-preview" :style="previewStyle">
        <span>预览</span>
        <p>夜把海面压成一张深色的纸。</p>
        <p>灯塔在远处亮着。</p>
        <small>{{ settings.font_size }} · {{ fontLabel }}</small>
      </div>
      <div v-if="tab === '排版'" class="reading-settings-typography">
        <div v-if="compact" class="reading-setting-row">
          <span>字号</span>
          <div class="reading-option-group" role="group" aria-label="字号">
            <button type="button" :disabled="sizeIndex === 0" aria-label="减小字号" @click="update({ font_size: fontSizes[sizeIndex - 1]!.value })">A−</button>
            <output aria-live="polite">{{ settings.font_size.slice(0, -2) }}</output>
            <button type="button" :disabled="sizeIndex === fontSizes.length - 1" aria-label="增大字号" @click="update({ font_size: fontSizes[sizeIndex + 1]!.value })">A＋</button>
          </div>
        </div>
        <div class="reading-setting-row reading-font-row">
          <span>字体</span>
          <button type="button" aria-haspopup="dialog" :aria-expanded="fontMenu" :aria-label="`字体，当前选择${fontLabel}`" @click="fontMenu = true">
            <span>{{ fontLabel }}</span><ChevronRight :size="17" aria-hidden="true" />
          </button>
        </div>
        <div v-if="!compact">
          <label class="field-label reading-size-label" :for="`${fieldId}-size`">字号 <output>{{ fontSizes[sizeIndex]?.label }}</output></label>
          <div class="reading-size-control"><span>A</span><AppSlider :id="`${fieldId}-size`" :model-value="sizeIndex" :max="fontSizes.length - 1" :aria-valuetext="fontSizes[sizeIndex]?.label" @update:model-value="update({ font_size: fontSizes[$event]!.value })" /><span>A</span></div>
          <div class="reading-size-range"><span>{{ fontSizes[0]?.value }}</span><span>{{ fontSizes[fontSizes.length - 1]?.value }}</span></div>
        </div>
      </div>
      <fieldset v-if="tab === '排版'" class="reading-settings-themes">
        <legend class="field-label">{{ compact ? '纸色' : '配色' }}</legend>
        <div class="reading-theme-options">
          <button v-for="theme in READING_THEMES" :key="theme.value" class="reading-theme" :class="{ 'is-selected': settings.bg_color === theme.bg_color }" type="button" :aria-label="theme.label" :aria-pressed="settings.bg_color === theme.bg_color" @click="update({ bg_color: theme.bg_color, color: theme.color })">
            <span class="reading-theme-preview" :style="{ backgroundColor: theme.bg_color, color: theme.color }" aria-hidden="true">
              <Check v-if="compact && settings.bg_color === theme.bg_color" :size="19" />
              <template v-else-if="!compact">
                <span class="reading-theme-sample">Aa</span>
                <span class="reading-theme-line" />
                <span class="reading-theme-line" />
              </template>
            </span>
            <span v-if="!compact" class="reading-theme-label">{{ theme.label }}</span>
          </button>
        </div>
      </fieldset>
      <template v-if="tab !== '翻页'">
        <div v-for="item in compact && tab === '排版' ? lineSpacing : READING_SPACING" :key="item.key" class="reading-setting-row">
          <span>{{ item.label }}</span>
          <AppSegments :label="item.label" :count="item.values.length" :index="item.values.findIndex(value => value === settings[item.key])">
            <button v-for="(value, index) in item.values" :key="value" type="button" :aria-pressed="settings[item.key] === value" @click="update({ [item.key]: value })">{{ ['紧凑', '适中', '宽松'][index] }}</button>
          </AppSegments>
        </div>
      </template>
      <template v-else>
        <div class="reading-setting-row">
          <span>模式</span>
          <AppSegments label="阅读模式" :count="modeKeys.length" :index="modeKeys.indexOf(settings.mode)">
            <button v-for="(label, mode) in modes" :key="mode" type="button" :aria-pressed="settings.mode === mode" @click="update({ mode })">{{ label }}</button>
          </AppSegments>
        </div>
        <div v-if="settings.mode === 'paged'" class="reading-setting-row">
          <span>动画</span>
          <AppSegments label="翻页动画" :count="animationKeys.length" :index="animationKeys.indexOf(settings.animation)">
            <button v-for="(label, animation) in READING_ANIMATIONS" :key="animation" type="button" :aria-pressed="settings.animation === animation" @click="update({ animation })">{{ label }}</button>
          </AppSegments>
        </div>
        <p v-if="settings.mode === 'paged'" class="reading-motion-hint">已跟随系统关闭动画。</p>
      </template>
    </div>
    <div class="reading-settings-footer">
      <button class="reading-settings-reset" type="button" @click="cancelSelection(); reset()">恢复默认</button>
      <button v-if="!compact" class="button button-primary" type="button" @click="closePanel">完成</button>
      <p v-if="error" class="reading-settings-error" role="status" aria-live="polite">{{ error }}</p>
    </div>
    <ReadingFontMenu v-if="fontMenu" :compact="compact" :current-label="fontLabel" @close="fontMenu = false" />
  </section>
</template>

<style scoped src="./ReadingSettings.css"></style>
