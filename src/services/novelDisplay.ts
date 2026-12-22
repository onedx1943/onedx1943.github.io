const versionLabel = /^(?:(?:校对|精校|精校对|完整|完结|完本|无删减|未删减|全本|全集|修订)版?)+(?:[+＋含]?番外(?:篇|全)?)?$/u

function removeVersionNotes(value: string): string {
  let result = value.trim()
  while (true) {
    const prefix = result.match(/^[（(【\[]([^（）()【】\[\]]+)[）)】\]]/u)
    if (prefix && versionLabel.test(prefix[1].replace(/\s/g, ''))) {
      result = result.slice(prefix[0].length).replace(/^[\s_—-]+/u, '')
      continue
    }
    const suffix = result.match(/[（(【\[]([^（）()【】\[\]]+)[）)】\]]$/u) ?? result.match(/[\s_—-]+([^\s_—-]+)$/u)
    if (!suffix || !versionLabel.test(suffix[1].replace(/\s/g, ''))) return result
    result = result.slice(0, suffix.index).replace(/[\s_—-]+$/u, '')
  }
}

export function getNovelDisplayInfo(value: string): { title: string; author: string } {
  const original = value.trim().replace(/\.txt$/iu, '').trim() || value.trim()
  // 单一书名号优先，保留合集中的多个书名以及书名号内的“作者：”等字样。
  const wrapped = original.match(/^([^《》]*)《([^《》]+)》([^《》]*)$/u)
  const details = removeVersionNotes(wrapped ? wrapped[3].trim() || wrapped[1] : original)
  const authorMatch = details.match(/([（(【\[])?作\s*者(?:[】\]]\s*[:：]?|\s*[:：∶_]|\s+)\s*([^《》]+)$/u)
    ?? details.match(/([（(【\[\s_—-]|^)by\s*[:：]?\s*(\p{Script=Han}[^《》]*)$/iu)
  let author = ''
  let name = details
  if (authorMatch) {
    const raw = authorMatch[2].trim()
    author = removeVersionNotes(/[（(【\[]/u.test(authorMatch[1]) ? raw.replace(/[）)】\]]$/u, '') : raw)
    if (author) name = details.slice(0, authorMatch.index).replace(/[\s_—-]+$/u, '')
  }
  const title = removeVersionNotes(wrapped?.[2] || name) || wrapped?.[2].trim()
  return title ? { title, author } : { title: original, author: '' }
}
