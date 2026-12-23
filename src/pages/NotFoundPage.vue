<script setup lang="ts">
import { MapPinOff } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import EmptyState from '../components/common/EmptyState.vue'
</script>

<template>
  <EmptyState :icon="MapPinOff" title="页面未找到" description="这个地址暂时不可用，可以从首页重新开始。">
    <RouterLink :to="{ name: 'novels' }" class="button button-primary">返回书架</RouterLink>
  </EmptyState>
</template>
