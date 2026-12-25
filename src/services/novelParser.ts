import type { NovelChapter } from '../types/novel'

const sectionLength = 20_000

// 在末段优先找换行、其次找句末。连续长段也不能拆开代理对或 CRLF。
function sectionEnd(text: string, limit: number) {
  if (/[\uDC00-\uDFFF]/.test(text[limit]) || (text[limit - 1] === '\r' && text[limit] === '\n')) limit--
  let sentence = 0
  for (let i = limit; i > limit - sectionLength / 5; i--) {
    const char = text[i - 1]
    if (char === '\n' || char === '\r') return i
    if (!sentence && /[。！？!?；;]/.test(char)) sentence = i
  }
  return sentence || limit
}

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
  const heading = /^([\t \u3000]*第{1,2}[0-9零○〇一二两三四五六七八九十百千廿卅卌壹贰叁肆伍陆柒捌玖拾佰仟万１２３４５６７８９０]{1,10}[章节節堂讲回集部分品卷]{1,2})(?:[\t \u3000.\-、]+[^\r\n]*)?[\t \u3000]*\r?$/gm
  const matches = [...content.matchAll(heading)]
  if (!matches.length) {
    throw new Error('未识别到章节，无法导入。章节标题需独占一行，例如“第一章 初见”。')
  }

  const chapters: NovelChapter[] = []
  function appendChapter(title: string, body: string) {
    // 仅用去尾空白后的长度判断是否分节，切片仍保留原文。
    const end = body.trimEnd().length
    if (end <= sectionLength) {
      chapters.push({ title, content: body })
      return
    }
    const parts: string[] = []
    let start = 0
    while (start + sectionLength < end) {
      const split = sectionEnd(body, start + sectionLength)
      parts.push(body.slice(start, split))
      start = split
    }
    parts.push(body.slice(start))
    parts.forEach((part, i) => chapters.push({ title: `${title}（${i + 1}/${parts.length}）`, content: part }))
  }

  const preface = content.slice(0, matches[0].index)
  if (preface.trim()) appendChapter('前言', preface)

  matches.forEach((match, index) => {
    const end = matches[index + 1]?.index ?? content.length
    const title = match[0].trim()
    // 章号和大段正文连在同一行时，避免把整段挂到目录和页眉。
    if (title.length > sectionLength) {
      appendChapter(match[1].trim(), content.slice(match.index + match[1].length, end))
      return
    }
    let start = match.index + match[0].length
    if (content[start] === '\n') start += 1
    appendChapter(title, content.slice(start, end))
  })
  return chapters
}
