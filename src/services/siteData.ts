import { clearMusicCache } from './musicStorage'
import { clearNovelContents } from './novelStorage'
import { clearLegacyData } from './legacyStorage'
import { useMusicDownloads } from '../composables/useMusicDownloads'
import { useMusicLibrary } from '../composables/useMusicLibrary'
import { useMusicPlayer } from '../composables/useMusicPlayer'
import { useSpeechPlayer } from '../composables/useSpeechPlayer'
import { useReadingFonts } from '../composables/useReadingFonts'
import { removeVoicePack } from '../composables/useVoicePack'
import { isTinyVoice } from './listeningSettings'

export async function clearDownloadedData(): Promise<void> {
  // 先释放下载和播放中的内容，避免清理后仍在使用被移除的缓存。
  useMusicDownloads().cancelAll()
  useMusicPlayer().clearQueue()
  const speech = useSpeechPlayer()
  if (speech.book.value?.source.kind === 'github' || isTinyVoice(speech.settings.value.voiceURI)) speech.clear()
  const failures: string[] = []
  for (const clear of [removeVoicePack, () => clearMusicCache('all'), clearNovelContents, useReadingFonts().clearDownloads, clearLegacyData]) {
    try { await clear() }
    catch (cause) { failures.push(cause instanceof Error ? cause.message : '部分下载内容清理失败。') }
  }
  await useMusicLibrary().load()
  if (failures.length) throw new Error('部分内容未清理：' + failures.join(' '))
}
