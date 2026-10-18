const versionLabel = /^(?:(?:校对|精校|完整|完结|无删减)版?|全本|全集)+$/u

function removeVersionNotes(value: string): string {
  let result = value.trim()
  while (true) {
    const note = result.match(/(?:（([^（）]+)）|\(([^()]+)\)|【([^【】]+)】|\[([^\[\]]+)\])$/u)
    const label = note?.slice(1).find((part) => part !== undefined)
    if (!note || !label || !versionLabel.test(label.replace(/\s/g, ''))) return result
    result = result.slice(0, note.index).trim()
  }
}

export function getNovelDisplayInfo(value: string): { title: string; author: string } {
  const original = value.trim()
  // 只识别明确的作者后缀，书名号内的“作者：”仍属于书名。
  const authorMatch = original.match(/作者\s*[:：]\s*([^《》]+)$/u)
  const author = authorMatch ? removeVersionNotes(authorMatch[1]) : ''
  const name = author ? original.slice(0, authorMatch!.index).trim() : original
  const title = removeVersionNotes(name)
  const wrappedTitle = title.match(/^《([^《》]+)》$/u)
  return { title: wrappedTitle?.[1] || title || original, author }
}
