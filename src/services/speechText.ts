import type { NovelChapter } from '../types/novel'

export interface SpeechSegment {
  text: string
  start: number
  end: number
}

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh') : null

function* characters(text: string) {
  if (graphemes) {
    for (const part of graphemes.segment(text)) yield part.segment
  } else {
    for (const match of text.matchAll(/.\p{M}*(?:\u200d.\p{M}*)*/gu)) yield match[0]
  }
}

function splitSentence(text: string, offset: number, result: SpeechSegment[]) {
  let start = 0
  function append(end: number) {
    const raw = text.slice(start, end)
    const value = raw.trim()
    if (value) {
      const from = offset + start + raw.length - raw.trimStart().length
      result.push({ text: value, start: from, end: from + value.length })
    }
    start = end
  }

  // 长句优先在自然停顿处拆分。没有停顿时按完整字符截断，避免拆开表情或组合字。
  if (text.length > 60) {
    let end = 0
    let pause = 0
    for (const char of characters(text)) {
      end += char.length
      if (/[，、,：:\s…]/u.test(char)) pause = end
      if (end - start >= 56 && text.length - end > 4) append(pause - start >= 16 ? pause : end)
    }
  }
  append(text.length)
}

export function chapterSpeechSegments(chapter: NovelChapter): SpeechSegment[] {
  const segments: SpeechSegment[] = []
  if (chapter.title.trim()) segments.push({ text: chapter.title.trim(), start: -1, end: 0 })
  // 直接从原文取范围，保留 CRLF、段首缩进和重复句子对位置的影响。
  for (const match of chapter.content.matchAll(/[^。！？!?；;\r\n]*[。！？!?；;]+[”’」』）】"]*|[^。！？!?；;\r\n]+/gu)) {
    splitSentence(match[0], match.index!, segments)
  }
  return segments
}

export function speechStartIndex(segments: SpeechSegment[], offset: number, exact: boolean) {
  const index = segments.findIndex(segment => segment.end > offset)
  if (index < 0) return Math.max(0, segments.length - 1)
  const segment = segments[index]
  if (exact && offset > segment.start) {
    let cut = 0
    for (const char of characters(segment.text)) {
      if (segment.start + cut + char.length > offset) break
      cut += char.length
    }
    const text = segment.text.slice(cut).trimStart()
    segments[index] = { text, start: segment.end - text.length, end: segment.end }
  }
  return index
}
