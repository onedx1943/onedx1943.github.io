import type { MusicTrack } from '../types/music'

function splitTitle(value: string): { title: string; artist: string } {
  const separator = /\s+-\s+/.exec(value)
  if (!separator) return { title: value, artist: '' }

  const artist = value.slice(0, separator.index).trim()
  const title = value.slice(separator.index + separator[0].length).trim()
  return artist && title ? { title, artist } : { title: value, artist: '' }
}

export function getMusicDisplayInfo(value: string | MusicTrack): { title: string; artist: string; album: string } {
  if (typeof value === 'string') return { ...splitTitle(value), album: '' }
  const fileTitle = value.fileName.replace(/\.(mp3|flac)$/i, '')
  const fallback = splitTitle(fileTitle)
  return {
    title: value.title && value.title !== fileTitle ? value.title : fallback.title,
    artist: value.artist || fallback.artist,
    album: value.album || '',
  }
}
