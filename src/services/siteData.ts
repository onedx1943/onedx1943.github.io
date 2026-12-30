import { clearMusicCache } from './musicStorage'
import { clearNovelContents } from './novelStorage'
import { clearPaginationCache } from './readerLayout'
import { clearLegacyData } from './legacyStorage'
import { useMusicDownloads } from '../composables/useMusicDownloads'
import { useMusicLibrary } from '../composables/useMusicLibrary'
import { useMusicPlayer } from '../composables/useMusicPlayer'
import { useSpeechPlayer } from '../composables/useSpeechPlayer'
import { useReadingFonts } from '../composables/useReadingFonts'
import { removeVoicePack } from '../composables/useVoicePack'
import { isTinyVoice } from './listeningSettings'

const cleaners = {
  books: clearNovelContents,
  pagination: clearPaginationCache,
  fonts: () => useReadingFonts().clearDownloads(),
  voices: () => removeVoicePack(),
  audio: () => clearMusicCache('audio'),
  images: () => clearMusicCache('images'),
  lyrics: () => clearMusicCache('lyrics'),
  legacy: clearLegacyData,
}

export type CleanupType = keyof typeof cleaners
export interface CleanupFailure { type: CleanupType; message: string }

export async function clearDownloadedData(types: CleanupType[], all = false): Promise<CleanupFailure[]> {
  // 只中断受影响的播放和下载。单独移除音频时，已载入的曲目仍可播放。
  if (types.includes('audio')) {
    useMusicDownloads().cancelAll()
    if (all) useMusicPlayer().clearQueue()
  }
  const speech = useSpeechPlayer()
  if ((types.includes('books') && speech.book.value?.source.kind === 'github')
    || (types.includes('voices') && speech.book.value && isTinyVoice(speech.settings.value.voiceURI))) speech.clear()

  // 同步启动各类清理，使在途写入立即失效。某项失败不影响其余项。
  const results = await Promise.allSettled(types.map(async type => cleaners[type]()))
  if (types.includes('audio') || types.includes('images')) await useMusicLibrary().load()
  return results.flatMap((result, index) => result.status === 'rejected'
    ? [{ type: types[index], message: result.reason instanceof Error ? result.reason.message : '清理失败，请重试。' }]
    : [])
}
