<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, BookOpen, Headphones } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import BookCover from '../components/novels/BookCover.vue'
import RecentReading from '../components/novels/RecentReading.vue'
import HomeMusicResume from '../components/music/HomeMusicResume.vue'
import RecentMusic from '../components/music/RecentMusic.vue'
import { useNovelShelf } from '../composables/useNovelShelf'
import { getNovelDisplayInfo } from '../services/novelDisplay'
import { useMusicLibrary } from '../composables/useMusicLibrary'
import { useMusicPlayer } from '../composables/useMusicPlayer'

const { books, loading, error, refresh } = useNovelShelf()
const { playlists, cachedTracks } = useMusicLibrary()
const { history, historyError, track: musicTrack, state: musicState, error: musicError, continueTrack } = useMusicPlayer()
const knownTracks = computed(() => new Map([
  ...playlists.value.flatMap(playlist => playlist.tracks), ...cachedTracks.value,
  ...(musicTrack.value ? [musicTrack.value] : []),
].map(track => [track.id, track])))
const recentMusic = computed(() => history.value.map(entry => ({ ...entry.track, ...knownTracks.value.get(entry.track.id) })))
const latestMusic = computed(() => recentMusic.value[0])
const latestMusicActive = computed(() => !!latestMusic.value && latestMusic.value.id === musicTrack.value?.id)
const readingCount = computed(() => books.value.filter(book => book.lastReadAt !== null && book.chapterIndex < book.chapterCount - 1).length)
const recentBooks = computed(() => books.value
  .filter((book) => book.lastReadAt !== null)
  .sort((first, second) => (second.lastReadAt ?? 0) - (first.lastReadAt ?? 0))
  .slice(0, 3))
const latestBook = computed(() => recentBooks.value[0])
const latestBookInfo = computed(() => latestBook.value ? getNovelDisplayInfo(latestBook.value.title) : null)
</script>

<template>
  <section class="home-hero" aria-labelledby="home-heading">
    <div class="home-introduction">
      <p class="home-welcome">欢迎回来，onedx</p>
      <h1 id="home-heading">读书。<br /><em>听歌。</em></h1>
      <p class="home-tagline">阅读与声音，随时继续。让界面退到光里，让内容留在眼前。</p>
      <div class="home-links">
        <RouterLink :to="{ name: 'novels' }"><BookOpen :size="17" aria-hidden="true" />我的书架</RouterLink>
        <RouterLink :to="{ name: 'music' }"><Headphones :size="17" aria-hidden="true" />我的音乐</RouterLink>
      </div>
      <dl class="home-stats"><div><dt>在读</dt><dd>{{ readingCount }}<small>本</small></dd></div><div><dt>歌单</dt><dd>{{ playlists.length }}<small>个</small></dd></div><div><dt>离线</dt><dd>{{ cachedTracks.length }}<small>首</small></dd></div></dl>
    </div>
    <div class="home-current-stack">
      <div class="home-current">
        <BookCover :title="latestBookInfo?.title || '我的书架'" :book-id="latestBook?.id || 'onedx-bookshelf'" :cover-url="latestBook?.coverUrl" />
        <div class="home-current-copy">
          <p class="home-current-label">{{ loading ? '正在读取书架…' : error ? '暂时无法读取书架' : latestBook ? '继续阅读' : '我的书架' }}</p>
          <h2>{{ latestBookInfo?.title || '下一段故事' }}</h2>
          <p v-if="latestBookInfo?.author" class="home-current-author">{{ latestBookInfo.author }} 著</p>
          <p class="home-current-chapter">{{ loading ? '读取当前浏览器保存的书籍与进度。' : error ? '请稍后重试，或前往书架查看。' : latestBook?.chapterTitle || '导入书籍，随时回到上次阅读的章节。' }}</p>
          <template v-if="latestBook"><div class="reading-progress" aria-hidden="true"><i :style="{ width: `${Math.round(latestBook.chapterIndex / latestBook.chapterCount * 100)}%` }" /></div><div class="home-progress-meta"><span>读至 {{ latestBook.chapterIndex + 1 }} / {{ latestBook.chapterCount }} 章</span><span>{{ Math.round(latestBook.chapterIndex / latestBook.chapterCount * 100) }}%</span></div></template>
          <RouterLink
            :to="latestBook ? { name: 'novel-reader', params: { bookId: latestBook.id } } : { name: 'novels' }"
            class="button button-primary home-continue"
          >{{ latestBook ? '继续阅读' : '进入书架' }} <ArrowRight :size="17" aria-hidden="true" /></RouterLink>
        </div>
      </div>
      <HomeMusicResume
        :track="latestMusic" :playing="latestMusicActive && musicState === 'playing'"
        :loading="latestMusicActive && musicState === 'loading'" :error="latestMusicActive ? musicError : ''"
        @play="continueTrack"
      />
    </div>
  </section>
  <RecentReading :books="recentBooks" :loading="loading" :error="error" @retry="refresh" />
  <RecentMusic :tracks="recentMusic" :active-track-id="musicTrack?.id" :playing="musicState === 'playing'" :error="historyError" @play="continueTrack" />
</template>

<style scoped src="./HomePage.css"></style>
