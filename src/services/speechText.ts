import type { NovelChapter } from '../types/novel'

export function chapterSpeechSegments(chapter: NovelChapter): string[] {
  const segments: string[] = []
  // 先读标题，正文按句换气；长句再分段，避免把整章交给语音引擎。
  for (const text of [chapter.title, chapter.content]) {
    const sentences = text.match(/[^。！？!?；;\r\n]+[。！？!?；;]*|[。！？!?；;]+/gu) ?? []
    for (const sentence of sentences) {
      const characters = Array.from(sentence.trim())
      for (let start = 0; start < characters.length; start += 100) {
        const segment = characters.slice(start, start + 100).join('').trim()
        if (segment) segments.push(segment)
      }
    }
  }
  return segments
}
