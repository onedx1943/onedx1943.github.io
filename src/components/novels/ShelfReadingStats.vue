<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { useReadingTimes } from '../../composables/useReadingTimes'
import type { NovelBook } from '../../types/novel'
import AppAnimatedNumber from '../common/AppAnimatedNumber.vue'
import AppDialog from '../common/AppDialog.vue'
import ReadingHistory from './ReadingHistory.vue'
import ReadingSeal from './ReadingSeal.vue'

const props = defineProps<{ books: NovelBook[] }>()
const { calendarFor, timeFor, loaded, error, refresh } = useReadingTimes()
const historyOpen = ref(false)
const calendar = computed(() => calendarFor(props.books))
const peak = computed(() => Math.max(1, ...calendar.value?.monthly.values ?? []))
const weekdays = '一二三四五六日'

function showHistory() {
  historyOpen.value = true
  void refresh()
}
</script>

<template>
  <section class="shelf-stats" aria-label="阅读统计">
    <button v-for="key in ['monthly', 'weekly'] as const" :key="key" type="button"
      aria-haspopup="dialog" title="查看阅读记录" @click="showHistory">
      <span class="period">
        {{ key === 'monthly' ? (calendar?.month ?? new Date().getMonth() + 1) + '月阅读' : '本周阅读' }}
        <ChevronRight :size="14" aria-hidden="true" />
      </span>
      <template v-if="calendar">
        <span class="duration">
          <template v-if="calendar[key].hours > 0"><b><AppAnimatedNumber :value="calendar[key].hours" /></b>小时</template>
          <b><AppAnimatedNumber :value="calendar[key].minutes" /></b>分钟
        </span>
        <span v-if="key === 'monthly'" class="bars" aria-hidden="true">
          <i v-for="(ms, i) in calendar.monthly.values" :key="i">
            <span :style="{ transform: 'scaleY(' + (ms ? Math.max(2 / 34, ms / peak) : 0) + ')' }"></span>
          </i>
        </span>
        <span v-else class="week">
          <span v-for="(ms, i) in calendar.weekly.values" :key="i" :class="{ read: ms > 0 }"
            :aria-label="'星期' + weekdays[i] + (ms > 0 ? '已阅读' : '未阅读')">
            <Transition name="stamp">
              <ReadingSeal v-if="ms > 0" kind="read" />
              <i v-else aria-hidden="true"></i>
            </Transition>
            {{ weekdays[i] }}
          </span>
        </span>
      </template>
      <span v-else class="duration">—</span>
    </button>
  </section>
  <AppDialog :open="historyOpen" title="阅读记录" @close="historyOpen = false">
    <ReadingHistory v-if="historyOpen" :books="books" :time-for="timeFor" :loaded="loaded" :error="error" />
  </AppDialog>
</template>

<style scoped src="./ShelfReadingStats.css"></style>
