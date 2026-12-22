<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { NovelChapter } from '../../types/novel'
import AppInput from '../common/AppInput.vue'

const props = defineProps<{ chapters: NovelChapter[]; disabled?: boolean }>()
const emit = defineEmits<{ jump: [index: number, offset: number, end: number] }>()
const input = ref('')
const query = computed(() => input.value.trim())
const list = ref<HTMLElement | null>(null)
const tail = ref<HTMLElement | null>(null)
const searching = ref(false)
const more = shallowRef<() => void>()
const matches = shallowRef<Match[]>([])
interface Match { index: number; offset: number; end: number; before: string; after: string }

// 大章也分块查找，块尾多读关键词长度减一，跨界命中只会出现一次。
function* findMatches(chapters: NovelChapter[], word: string) {
  const size = 32768
  for (let index = 0; index < chapters.length; index++) {
    const text = chapters[index].content
    for (let start = 0; start < text.length; start += size) {
      const chunk = text.slice(start, start + size + word.length - 1)
      for (let i = chunk.indexOf(word); i >= 0; i = chunk.indexOf(word, i + 1)) {
        const offset = start + i
        const end = offset + word.length
        yield { index, offset, end, before: text.slice(Math.max(0, offset - 18), offset), after: text.slice(end, end + 30) }
      }
      yield null
    }
  }
}

watch([query, () => props.chapters], ([word, chapters], _, onCleanup) => {
  matches.value = []
  if (list.value) list.value.scrollTop = 0
  searching.value = !!word
  if (!word) return

  const source = findMatches(chapters, word)
  const hits: Match[] = []
  let limit = 40
  function scan() {
    more.value = undefined
    searching.value = true
    const until = performance.now() + 5
    do {
      const hit = source.next()
      if (hit.done) { searching.value = false; break }
      if (hit.value) hits.push(hit.value)
      if (hits.length > limit) {
        searching.value = false
        more.value = () => { limit += 40; scan() }
        break
      }
    } while (performance.now() < until)
    if (matches.value.length < Math.min(limit, hits.length)) matches.value = hits.slice(0, limit)
    if (searching.value) timer = window.setTimeout(scan)
  }
  let timer = window.setTimeout(scan, 150)
  onCleanup(() => {
    window.clearTimeout(timer)
    more.value = undefined
  })
})

// 每批渲染后重新观察末尾，列表尚未填满时也能自动续查。
watch(more, (load, _, onCleanup) => {
  if (!load || !list.value || !tail.value) return
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && more.value === load) load()
  }, { root: list.value, rootMargin: '0px 0px 180px' })
  observer.observe(tail.value)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

function finishInput(event: KeyboardEvent) {
  if (!event.isComposing && event.target instanceof HTMLInputElement) event.target.blur()
}
</script>

<template>
  <div class="reader-search">
    <AppInput v-model="input" type="search" aria-label="搜索全书正文" placeholder="搜索全书正文" autocomplete="off"
      enterkeyhint="search" @keydown.enter="finishInput" />
    <p v-if="query && !matches.length" role="status">
      <template v-if="searching">正在查找…</template>
      <template v-else>没有找到匹配的正文</template>
    </p>
  </div>
  <nav ref="list" class="search-results" aria-label="全文搜索结果" :aria-busy="searching">
    <template v-for="(hit, i) in matches" :key="`${hit.index}-${hit.offset}`">
      <h4 v-if="hit.index !== matches[i - 1]?.index">{{ chapters[hit.index].title }}</h4>
      <button type="button" :disabled="disabled" @click="emit('jump', hit.index, hit.offset, hit.end)">
        {{ hit.before }}<mark>{{ query }}</mark>{{ hit.after }}
      </button>
    </template>
    <div v-if="more" ref="tail" class="search-tail" aria-hidden="true" />
  </nav>
</template>

<style scoped src="./ReaderSearch.css"></style>
