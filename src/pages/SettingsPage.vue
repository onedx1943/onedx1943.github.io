<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, Database, Headphones, KeyRound, Music2, RefreshCw } from '@lucide/vue'
import IconButton from '../components/common/IconButton.vue'
import OfflineStatus from '../components/common/OfflineStatus.vue'
import TokenSettings from '../components/settings/TokenSettings.vue'
import ListeningSettings from '../components/settings/ListeningSettings.vue'
import MusicSettings from '../components/settings/MusicSettings.vue'
import CacheSettings from '../components/settings/CacheSettings.vue'

const sections = [
  { id: 'settings-listening', label: '听书设置', icon: Headphones, panel: ListeningSettings },
  { id: 'settings-music', label: '音乐设置', icon: Music2, panel: MusicSettings },
  { id: 'settings-token', label: 'GitHub Token', icon: KeyRound, panel: TokenSettings },
  { id: 'settings-cache', label: '本地数据', icon: Database, panel: CacheSettings },
]
const route = useRoute()
const activeSection = ref(sections[0].id)
const collapsed = ref(false)
const switched = ref(false)

function refreshPage() {
  window.location.reload()
}

function selectSection(id: string, toggle = false) {
  collapsed.value = toggle && activeSection.value === id && !collapsed.value
  activeSection.value = id
}

watch(() => route.hash, hash => {
  const target = sections.find(section => '#' + section.id === hash)
  activeSection.value = target?.id ?? sections[0].id
  collapsed.value = !target
}, { immediate: true })
watch(activeSection, () => { switched.value = true })
</script>

<template>
  <section class="settings-page" aria-labelledby="settings-heading">
    <header class="settings-heading">
      <h1 id="settings-heading">设置</h1>
      <IconButton label="刷新页面" @click="refreshPage"><RefreshCw :size="21" aria-hidden="true" /></IconButton>
    </header>
    <div class="settings-layout" :class="{ 'has-switched': switched }">
      <nav class="settings-navigation" aria-label="设置分类"
        :style="{ '--section-index': sections.findIndex(section => section.id === activeSection) }">
        <button v-for="section in sections" :key="section.id" type="button"
          :aria-current="activeSection === section.id ? 'true' : undefined"
          :aria-controls="section.id" @click="selectSection(section.id)">
          <component :is="section.icon" :size="20" aria-hidden="true" />{{ section.label }}
        </button>
      </nav>
      <div>
        <section v-for="section in sections" :id="section.id" :key="section.id" class="settings-group"
          :class="{ 'is-current': section.id === activeSection, 'is-expanded': section.id === activeSection && !collapsed }"
          :aria-labelledby="section.id + '-heading'">
          <h2 :id="section.id + '-heading'">
            <span>{{ section.label }}</span>
            <button type="button" :aria-expanded="section.id === activeSection && !collapsed"
              :aria-controls="section.id + '-body'" @click="selectSection(section.id, true)">
              <component :is="section.icon" :size="22" :stroke-width="1.7" aria-hidden="true" />
              {{ section.label }}
              <ChevronDown class="settings-chevron" :size="21" aria-hidden="true" />
            </button>
          </h2>
          <div :id="section.id + '-body'" class="settings-body">
            <div class="settings-fields">
              <component :is="section.panel" v-bind="section.id === 'settings-cache' ? { active: section.id === activeSection && !collapsed } : {}" />
            </div>
          </div>
        </section>
        <OfflineStatus show-version />
      </div>
    </div>
  </section>
</template>

<style scoped src="./SettingsPage.css"></style>
