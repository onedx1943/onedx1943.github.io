import type { GithubLyric, MusicTrack } from '../types/music'
import { API_ORIGIN, contentsUrl, githubRequest, isRecord, parseContentsUrl, readJson, requirePublicRepository } from './githubContents'
import type { ContentsLocation } from './githubContents'

export const DEFAULT_MUSIC_API = `${API_ORIGIN}/repos/onedx1943/musicLowBitRate/contents`
export const DEFAULT_LYRICS_API = `${API_ORIGIN}/repos/onedx1943/Lyrics/contents`

interface GithubFile {
  location: ContentsLocation
  name: string
  size: number
  downloadUrl: unknown
}

interface SkippedMusicFile {
  name: string
  reason: string
}

async function loadTree(input: string, extension: RegExp, signal: AbortSignal, skipFile?: (name: string, cause: unknown) => void): Promise<GithubFile[]> {
  const root = parseContentsUrl(input)
  await requirePublicRepository(root, signal)
  const pending = [root]
  const files: GithubFile[] = []

  while (pending.length) {
    const location = pending.shift()!
    const data = await githubRequest(contentsUrl(location), 'application/vnd.github+json', signal, true, readJson)
    if (!Array.isArray(data)) throw new Error('请输入目录的 Contents API 地址，不能使用单个文件的地址。')
    // Contents API 超过 1,000 项时不能保证完整，保留原歌单而不是写入不完整的快照。
    if (data.length >= 1000) throw new Error('目录包含至少 1,000 项，无法确认已完整读取。请改用更小的子目录。')

    for (const item of data) {
      if (!isRecord(item) || typeof item.type !== 'string' || typeof item.name !== 'string') {
        const cause = new Error('GitHub 返回的目录数据不完整，请稍后重试。')
        if (isRecord(item) && item.type === 'file' && skipFile) {
          skipFile('未命名文件', cause)
          continue
        }
        throw cause
      }
      if (item.type !== 'dir' && (item.type !== 'file' || !extension.test(item.name) || item.submodule_git_url)) continue
      try {
        const path = [...location.path, item.name]
        if (!item.name || /[/\\\u0000-\u001f\u007f]/.test(item.name) || item.name === '.' || item.name === '..' || item.path !== path.join('/')) {
          throw new Error('GitHub 返回的目录路径不正确，请重新加载。')
        }
        const child = { ...location, path }
        if (item.type === 'dir') {
          pending.push(child)
        } else {
          if (typeof item.size !== 'number' || !Number.isFinite(item.size) || item.size < 0) throw new Error('GitHub 返回的文件大小无效，请重新加载。')
          files.push({ location: child, name: item.name, size: item.size, downloadUrl: item.download_url })
        }
      } catch (cause) {
        if (item.type === 'file' && skipFile) skipFile(item.name, cause)
        else throw cause
      }
    }
  }

  return files.sort((a, b) => contentsUrl(a.location).localeCompare(contentsUrl(b.location), 'zh-CN', { numeric: true }))
}

function audioUrl(file: GithubFile): string {
  const invalid = new Error('公开音频地址无效。')
  if (typeof file.downloadUrl !== 'string') throw invalid
  let url: URL
  let segments: string[]
  try {
    // GitHub 可能返回未编码的文件路径；先编码已校验的路径，避免文件名中的 #、? 被当成 URL 分隔符。
    const rawPath = `/${file.location.path.join('/')}`
    const encodedPath = `/${file.location.path.map(encodeURIComponent).join('/')}`
    const downloadUrl = file.downloadUrl.endsWith(rawPath)
      ? file.downloadUrl.slice(0, -rawPath.length) + encodedPath
      : file.downloadUrl
    url = new URL(downloadUrl)
    segments = url.pathname.split('/').slice(1).map(decodeURIComponent)
  } catch {
    throw invalid
  }
  if (url.origin !== 'https://raw.githubusercontent.com' || url.username || url.password || url.hash || url.search) throw invalid
  if (segments[0]?.toLowerCase() !== file.location.owner.toLowerCase() || segments[1]?.toLowerCase() !== file.location.repo.toLowerCase()) throw invalid
  if (segments.length < file.location.path.length + 3 || segments.slice(-file.location.path.length).join('/') !== file.location.path.join('/')) throw invalid
  return url.href
}

export async function loadMusicTracks(apiUrl: string, signal: AbortSignal): Promise<{ tracks: MusicTrack[]; skipped: SkippedMusicFile[] }> {
  const skipped: SkippedMusicFile[] = []
  const skipFile = (name: string, cause: unknown) => {
    skipped.push({ name, reason: cause instanceof Error ? cause.message : '歌曲信息无效。' })
  }
  const files = await loadTree(apiUrl, /\.(mp3|flac)$/i, signal, skipFile)
  const tracks: MusicTrack[] = []
  for (const file of files) {
    try {
      const canonicalUrl = contentsUrl(file.location)
      tracks.push({
        id: canonicalUrl,
        fileName: file.name,
        title: file.name.replace(/\.(mp3|flac)$/i, ''),
        apiUrl: canonicalUrl,
        audioUrl: audioUrl(file),
        size: file.size,
      })
    } catch (cause) {
      skipFile(file.name, cause)
    }
  }
  return { tracks, skipped }
}

export async function loadLyricIndex(apiUrl: string, signal: AbortSignal): Promise<GithubLyric[]> {
  const files = await loadTree(apiUrl, /\.lrc$/i, signal)
  return files.map((file) => ({ name: file.name, apiUrl: contentsUrl(file.location) }))
}

export async function loadLyricText(entry: GithubLyric, signal: AbortSignal): Promise<string> {
  const location = parseContentsUrl(entry.apiUrl)
  if (!/\.lrc$/i.test(location.path.at(-1) ?? '')) throw new Error('仅支持 LRC 歌词文件。')
  await requirePublicRepository(location, signal)
  return githubRequest(contentsUrl(location), 'application/vnd.github.raw+json', signal, true, (response) => response.text())
}
