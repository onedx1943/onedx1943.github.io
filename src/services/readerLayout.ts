import type { NovelChapter } from '../types/novel'

export interface TextSpan { start: number; end: number }

export function paginationKey(id: string) { return 'onedx:v1:pagination:' + id }

interface Paragraph extends TextSpan { text: string }

// 换行和缩进只在视觉层合并，朗读、重排和续读始终使用原文坐标。
export function paragraphs(content: string) {
  const result: Paragraph[] = []
  for (const match of content.matchAll(/[^\r\n]+/g)) {
    const text = match[0].trim()
    if (!text) continue
    const start = match.index + match[0].indexOf(text)
    result.push({ start, end: start + text.length, text })
  }
  return result
}

export function chapterStarts(chapters: NovelChapter[]) {
  const starts = [0]
  for (const chapter of chapters) starts.push(starts[starts.length - 1] + chapter.content.length)
  return starts
}

function lowerBound(length: number, matches: (index: number) => boolean) {
  let low = 0
  let high = length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (matches(mid)) high = mid
    else low = mid + 1
  }
  return low
}

function glyphRect(element: HTMLElement, index: number) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = (node as Text).length
    if (index < length) {
      const range = document.createRange()
      range.setStart(node, Math.max(0, index))
      range.setEnd(node, Math.max(0, index) + 1)
      return range.getBoundingClientRect()
    }
    index -= length
  }
  return element.getBoundingClientRect()
}

export function textRect(root: HTMLElement, offset: number) {
  const lines = root.querySelectorAll<HTMLElement>('p[data-offset]')
  const i = lowerBound(lines.length, n => Number(lines[n].dataset.end) > offset)
  const line = lines[Math.min(i, lines.length - 1)]
  if (!line || offset < 0) return root.querySelector('h2')?.getBoundingClientRect() ?? root.getBoundingClientRect()
  const start = Number(line.dataset.offset)
  return glyphRect(line, Math.min(offset, Number(line.dataset.end) - 1) - start)
}

// 先二分段落，再按浏览器实际断行查找页首，避免逐字测量整章。
export function firstOffset(root: HTMLElement, visible: (rect: DOMRect) => boolean) {
  const lines = root.querySelectorAll<HTMLElement>('p[data-offset]')
  const i = lowerBound(lines.length, n => {
    const line = lines[n]
    return visible(glyphRect(line, Number(line.dataset.end) - Number(line.dataset.offset) - 1))
  })
  const line = lines[i]
  if (!line) return lines.length ? Number(lines[lines.length - 1].dataset.end) : -1
  const start = Number(line.dataset.offset)
  return start + lowerBound(Number(line.dataset.end) - start, n => visible(glyphRect(line, n)))
}
