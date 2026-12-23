<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, Headphones, Settings } from '@lucide/vue'
import { RouterLink, useRoute } from 'vue-router'
import { useMusicPlayer } from '../../composables/useMusicPlayer'
import AppSegments from '../common/AppSegments.vue'
import PlayingIndicator from '../music/PlayingIndicator.vue'

const route = useRoute()
const { state } = useMusicPlayer()
const navigation = [
  { name: 'novels', label: '书架', icon: BookOpen },
  { name: 'music', label: '音乐', icon: Headphones },
  { name: 'settings', label: '设置', icon: Settings },
]
const selected = computed(() => navigation.findIndex(item => item.name === route.name))
</script>

<template>
  <div class="site-navigation">
    <header class="app-header" :class="{ 'nav-only': route.name !== 'novels' }">
      <RouterLink :to="{ name: 'novels' }" class="brand" aria-label="onedx 书架">
        <img src="/icons/onedx-192.png" width="46" height="46" alt="" />onedx
      </RouterLink>
      <div id="shelf-actions"></div>
    </header>
    <AppSegments navigation class="navigation glass-surface" label="主导航" :count="navigation.length" :index="selected">
      <RouterLink v-for="item in navigation" :key="item.name" :to="{ name: item.name }"
        class="navigation-link" exact-active-class="is-active"
        :aria-label="item.name === 'music' && state === 'playing' ? '音乐，正在播放' : item.label">
        <span class="nav-icon">
          <component :is="item.icon" :size="23" :stroke-width="1.85" aria-hidden="true" />
          <PlayingIndicator v-if="item.name === 'music' && state === 'playing'" />
        </span>
        {{ item.label }}
      </RouterLink>
    </AppSegments>
  </div>
</template>

<style scoped src="./AppSidebar.css"></style>
