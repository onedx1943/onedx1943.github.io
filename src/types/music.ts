export interface MusicTrack {
  id: string
  fileName: string
  title: string
  apiUrl: string
  audioUrl: string
  size: number
  artist?: string
  album?: string
  artwork?: string
  metadataRead?: true
}

export interface MusicPlaylist {
  id: string
  name: string
  kind: 'local' | 'github'
  apiUrl: string
  tracks: MusicTrack[]
  syncedAt: number | null
}

export interface LyricLine {
  time: number
  text: string
}

export interface GithubLyric {
  name: string
  apiUrl: string
}
