import { computed } from 'vue'
import { useMusicPlayer } from './useMusicPlayer'

export function useMusicLyrics() {
  const { lyrics, currentTime } = useMusicPlayer()
  const hasLyrics = computed(() => !!(lyrics.value?.lines.length || lyrics.value?.plainText))
  const activeIndex = computed(() => {
    const lines = lyrics.value?.lines ?? []
    let index = -1
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]!.time > currentTime.value) break
      index = i
    }
    return index
  })
  const currentLine = computed(() => {
    const line = lyrics.value?.lines[activeIndex.value]
    return line ? line.text || '♪' : ''
  })

  return { activeIndex, currentLine, hasLyrics }
}
