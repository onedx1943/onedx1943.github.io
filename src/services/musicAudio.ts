import { parseContentsUrl } from './githubContents'
import type { MusicTrack } from '../types/music'

export async function downloadMusicAudio(track: MusicTrack, signal: AbortSignal, progress: (fraction: number | null) => void): Promise<Blob> {
  const location = parseContentsUrl(track.apiUrl)
  const url = new URL(track.audioUrl)
  const path = url.pathname.split('/').slice(1).map(decodeURIComponent)
  if (url.origin !== 'https://raw.githubusercontent.com' || url.username || url.password || url.search || url.hash
    || path[0]?.toLowerCase() !== location.owner.toLowerCase() || path[1]?.toLowerCase() !== location.repo.toLowerCase()
    || path.slice(-location.path.length).join('/') !== location.path.join('/')) {
    throw new Error('音频地址无效，请重新同步歌单。')
  }
  const request = new AbortController()
  const cancel = () => request.abort()
  signal.addEventListener('abort', cancel, { once: true })
  if (signal.aborted) cancel()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; request.abort() }, 120_000)
  try {
    // 音频仅从公开 Raw 地址读取，不向下载地址发送 GitHub Token。
    const response = await fetch(url, { signal: request.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })
    if (!response.ok) throw new Error(`音频读取失败（${response.status}），请检查网络或重新同步歌单。`)
    const total = Number(response.headers.get('content-length'))
    const reader = response.body?.getReader()
    if (!reader) return await response.blob()
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let received = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.byteLength
      progress(total > 0 ? Math.min(received / total, 1) : null)
    }
    if (!received) throw new Error('音频文件为空，请重新同步歌单。')
    return new Blob(chunks, { type: /\.flac$/i.test(track.fileName) ? 'audio/flac' : 'audio/mpeg' })
  } catch (cause) {
    if (signal.aborted) throw cause
    if (timedOut) throw new Error('音频下载超时，请检查网络后重试。')
    if (cause instanceof TypeError) throw new Error('无法下载音频。已缓存的音乐仍可播放，请检查网络后重试。')
    throw cause
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}
