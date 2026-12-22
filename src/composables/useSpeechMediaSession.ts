import { computed, watch } from 'vue'
import { isTinyVoice } from '../services/listeningSettings'
import { getNovelDisplayInfo } from '../services/novelDisplay'
import { useMusicPlayer } from './useMusicPlayer'
import { useSpeechPlayer } from './useSpeechPlayer'

export function useSpeechMediaSession() {
  const session = navigator.mediaSession
  if (!session) return
  const player = useSpeechPlayer()
  const music = useMusicPlayer()
  // 页面只有一个媒体会话。两边都暂停时，下一次按播放仍应继续刚才的声音。
  const active = computed<boolean>(previous => {
    if (!player.book.value || !isTinyVoice(player.settings.value.voiceURI)) return false
    if (player.state.value === 'playing') return true
    if (player.state.value !== 'paused') return false
    if (music.state.value === 'paused') return previous ?? false
    return music.state.value !== 'playing' && music.state.value !== 'loading'
  })

  function bind(action: MediaSessionAction, handler: (() => void) | null) {
    try { session.setActionHandler(action, handler) } catch { /* 不同系统支持的按键不同。 */ }
  }

  watch(active, (enabled, _, onCleanup) => {
    if (!enabled) return
    bind('play', () => { if (player.state.value === 'paused') player.toggle() })
    bind('pause', () => { if (player.state.value === 'playing') player.toggle() })
    bind('stop', player.clear)
    bind('previoustrack', () => player.changeChapter(-1))
    bind('nexttrack', () => player.changeChapter(1))
    onCleanup(() => {
      for (const action of ['play', 'pause', 'stop', 'previoustrack', 'nexttrack'] as const) bind(action, null)
      session.metadata = null
      session.playbackState = 'none'
    })
  }, { immediate: true })

  watch([active, player.state], ([enabled, state]) => {
    if (enabled) session.playbackState = state === 'playing' ? 'playing' : 'paused'
  }, { immediate: true })

  watch([active, () => player.book.value?.id, () => player.book.value?.chapterIndex], ([enabled]) => {
    const book = player.book.value
    if (!enabled || !book || typeof MediaMetadata === 'undefined') return
    const info = getNovelDisplayInfo(book.title)
    session.metadata = new MediaMetadata({
      title: info.title,
      artist: book.chapterTitle,
      album: info.author,
      artwork: book.coverUrl ? [{ src: book.coverUrl }] : [{ src: '/icons/onedx-512.png', sizes: '512x512', type: 'image/png' }],
    })
  }, { immediate: true })
}
