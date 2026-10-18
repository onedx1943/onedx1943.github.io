import type { MusicTrack } from '../types/music'

export async function readMusicMetadata(blob: Blob): Promise<Partial<MusicTrack>> {
  try {
    const { parseBlob, selectCover } = await import('music-metadata')
    const { common } = await parseBlob(blob, { duration: false })
    const metadata: Partial<MusicTrack> = { metadataRead: true }
    if (common.title?.trim()) metadata.title = common.title.trim()
    if (common.artist?.trim()) metadata.artist = common.artist.trim()
    if (common.album?.trim()) metadata.album = common.album.trim()
    const picture = selectCover(common.picture)
    if (picture) {
      const bytes = new Uint8Array(picture.data)
      const image = new Blob([bytes], { type: picture.format })
      metadata.artwork = await new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
        reader.onerror = () => resolve('')
        reader.onabort = () => resolve('')
        reader.readAsDataURL(image)
      })
    }
    return metadata
  } catch {
    // 标签缺失或损坏不影响音频播放，也不在每次播放时重复解析。
    return { metadataRead: true }
  }
}
