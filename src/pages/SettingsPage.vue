<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Database, Headphones, KeyRound, Music2 } from '@lucide/vue'
import TokenSettings from '../components/settings/TokenSettings.vue'
import ListeningSettings from '../components/settings/ListeningSettings.vue'
import MusicSettings from '../components/settings/MusicSettings.vue'
import CacheSettings from '../components/settings/CacheSettings.vue'

const sections = [
  { id: 'settings-token', label: 'GitHub Token', icon: KeyRound },
  { id: 'settings-listening', label: '听书设置', icon: Headphones },
  { id: 'settings-music', label: '音乐设置', icon: Music2 },
  { id: 'settings-cache', label: '本地数据', icon: Database },
]
const route = useRoute()
const activeSection = ref('settings-token')
watch(() => route.hash, hash => {
  activeSection.value = sections.find(section => '#' + section.id === hash)?.id ?? 'settings-token'
}, { immediate: true })

function selectSection(id: string) {
  activeSection.value = id
  document.getElementById(id)?.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <section class="settings-page" aria-labelledby="settings-heading">
    <header class="settings-page-heading">
      <div>
        <p class="settings-eyebrow">偏好 · SETTINGS</p>
        <h1 id="settings-heading">设置</h1>
        <p class="settings-introduction">同步、听书、音乐与本地数据，都在这一层玻璃下面。</p>
      </div>
      <span class="settings-browser-status"><i aria-hidden="true"></i>数据保存在当前浏览器</span>
    </header>
    <div class="settings-layout">
      <nav class="settings-navigation" aria-label="设置分类">
        <button v-for="section in sections" :key="section.id" type="button" :class="{ 'is-active': activeSection === section.id }" :aria-current="activeSection === section.id ? 'location' : undefined" :aria-controls="section.id" @click="selectSection(section.id)">
          <span><component :is="section.icon" :size="16" aria-hidden="true" /></span>{{ section.label }}
        </button>
      </nav>
      <div class="settings-panels">
        <TokenSettings id="settings-token" />
        <ListeningSettings id="settings-listening" />
        <MusicSettings id="settings-music" />
        <CacheSettings id="settings-cache" />
      </div>
    </div>
  </section>
</template>

<style scoped src="./SettingsPage.css"></style>
