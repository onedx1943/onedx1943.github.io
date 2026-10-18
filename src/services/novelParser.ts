import type { NovelChapter } from '../types/novel'

export function decodeNovelText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw new Error('文件不是有效的 UTF-8 编码，请转换为 UTF-8 后重新导入。')
  }
}

export function parseNovelText(text: string): NovelChapter[] {
  const content = text.replace(/^\uFEFF/, '')
  if (!content.trim()) {
    throw new Error('文件内容为空，无法导入。')
  }

  // 沿用旧版章节编号形式，限定整行匹配，避免截断正文中的章节引用。
  const heading = /^[\t \u3000]*第{1,2}[0-9零○〇一二两三四五六七八九十百千廿卅卌壹贰叁肆伍陆柒捌玖拾佰仟万１２３４５６７８９０]{1,10}[章节節堂讲回集部分品卷]{1,2}(?:[\t \u3000.\-、]+[^\r\n]*)?[\t \u3000]*\r?$/gm
  const matches = [...content.matchAll(heading)]
  if (!matches.length) {
    throw new Error('未识别到章节，无法导入。章节标题需独占一行，例如“第一章 初见”。')
  }

  const chapters: NovelChapter[] = []
  const preface = content.slice(0, matches[0].index)
  if (preface.trim()) {
    chapters.push({ title: '前言', content: preface })
  }

  matches.forEach((match, index) => {
    let start = match.index + match[0].length
    if (content[start] === '\n') start += 1
    chapters.push({
      title: match[0].trim(),
      content: content.slice(start, matches[index + 1]?.index ?? content.length),
    })
  })
  return chapters
}
