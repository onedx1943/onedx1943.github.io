import type { GithubLyric, LyricLine, MusicTrack } from '../types/music'

export function parseLrc(text: string): { lines: LyricLine[]; plainText: string } {
  const lines: LyricLine[] = []
  const plain: string[] = []
  for (const sourceLine of text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)) {
    const timestamps = [...sourceLine.matchAll(/\[(\d+):([0-5]?\d)(?:[.:](\d{1,3}))?\]/g)]
    if (timestamps.length) {
      const content = sourceLine.replace(/\[\d+:[0-5]?\d(?:[.:]\d{1,3})?\]/g, '').trim()
      if (content) plain.push(content)
      for (const match of timestamps) {
        const time = Number(match[1]) * 60 + Number(match[2]) + Number(`0.${match[3] ?? '0'}`)
        lines.push({ time, text: content })
      }
    } else if (!/^\s*\[(ar|al|ti|au|by|re|ve|length|offset):[^\]]*\]\s*$/i.test(sourceLine)) {
      plain.push(sourceLine)
    }
  }
  lines.sort((a, b) => a.time - b.time)
  return { lines, plainText: plain.join('\n').trim() }
}

function lyricName(name: string): string {
  return name.replace(/\.(mp3|flac|lrc)$/i, '').replaceAll(':', '').trim()
}

export function findTrackLyrics(entries: GithubLyric[], track: MusicTrack): GithubLyric | undefined {
  const names = [lyricName(track.title), lyricName(track.fileName)].filter(Boolean)
  const sorted = [...entries].sort((a, b) => a.apiUrl.localeCompare(b.apiUrl, 'zh-CN', { numeric: true }))
  for (const name of names) {
    const entry = sorted.find((candidate) => lyricName(candidate.name) === name)
    if (entry) return entry
  }
  for (const name of names) {
    const entry = sorted.find((candidate) => lyricName(candidate.name).includes(name))
    if (entry) return entry
  }
  return undefined
}
