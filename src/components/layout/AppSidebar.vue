<script setup lang="ts">
import { BookOpen, Headphones, House, Settings2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'

const navigation = [
  { name: 'home', label: '首页', icon: House },
  { name: 'novels', label: '书架', icon: BookOpen },
  { name: 'music', label: '音乐', icon: Headphones },
  { name: 'settings', label: '设置', icon: Settings2 },
]
</script>

<template>
  <header class="app-header">
    <RouterLink :to="{ name: 'home' }" class="brand" aria-label="onedx 首页">
      onedx<span aria-hidden="true">.</span>
    </RouterLink>
    <nav class="navigation" aria-label="主导航">
      <RouterLink v-for="item in navigation" :key="item.name" :to="{ name: item.name }" class="navigation-link" :class="{ 'mobile-settings': item.name === 'settings' }" exact-active-class="is-active">
        <component :is="item.icon" :size="19" :stroke-width="1.6" aria-hidden="true" />
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>
    <RouterLink :to="{ name: 'settings' }" class="navigation-settings" exact-active-class="is-active" aria-label="设置" title="设置"><Settings2 :size="20" :stroke-width="1.6" aria-hidden="true" /></RouterLink>
  </header>
</template>

<style scoped src="./AppSidebar.css"></style>