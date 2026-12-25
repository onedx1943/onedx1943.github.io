import { API_ORIGIN, contentsUrl, githubRequest, isRecord, parseContentsUrl, readJson, requirePublicRepository } from './githubContents'

export const DEFAULT_NOVEL_API = `${API_ORIGIN}/repos/onedx1943/Files/contents`

export interface GithubNovelEntry {
  kind: 'directory' | 'file'
  name: string
  apiUrl: string
  size: number
}

export interface GithubNovelDirectory {
  apiUrl: string
  label: string
  parentUrl: string | null
  entries: GithubNovelEntry[]
  mayBeTruncated: boolean
}

export async function loadGithubNovelDirectory(input: string, signal: AbortSignal): Promise<GithubNovelDirectory> {
  const location = parseContentsUrl(input)
  await requirePublicRepository(location, signal)
  const apiUrl = contentsUrl(location)
  const data = await githubRequest(apiUrl, 'application/vnd.github+json', signal, readJson)
  if (!Array.isArray(data)) throw new Error('这个地址指向文件，请输入其所在目录的 Contents API 地址。')

  const entries: GithubNovelEntry[] = []
  for (const item of data) {
    if (!isRecord(item) || typeof item.type !== 'string' || typeof item.name !== 'string' || typeof item.path !== 'string') {
      throw new Error('GitHub 返回的目录数据不完整，请稍后重试。')
    }
    if (item.type !== 'dir' && (item.type !== 'file' || !/\.txt$/i.test(item.name) || item.submodule_git_url)) continue
    const expectedPath = [...location.path, item.name].join('/')
    if (!item.name || /[/\\\u0000-\u001f\u007f]/.test(item.name) || item.name === '.' || item.name === '..' || item.path !== expectedPath) {
      throw new Error('GitHub 返回的目录路径不正确，请重新加载。')
    }
    if (typeof item.size !== 'number' || !Number.isFinite(item.size) || item.size < 0) throw new Error('GitHub 返回的文件大小无效，请重新加载。')
    entries.push({
      kind: item.type === 'dir' ? 'directory' : 'file',
      name: item.name,
      apiUrl: contentsUrl({ ...location, path: [...location.path, item.name] }),
      size: item.size,
    })
  }
  entries.sort((a, b) => Number(b.kind === 'directory') - Number(a.kind === 'directory') || a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
  return {
    apiUrl,
    label: `${location.owner}/${location.repo}${location.path.length ? ` / ${location.path.join(' / ')}` : ''}${location.ref ? `（${location.ref}）` : ''}`,
    parentUrl: location.path.length ? contentsUrl({ ...location, path: location.path.slice(0, -1) }) : null,
    entries,
    mayBeTruncated: data.length >= 1000,
  }
}

export async function downloadGithubNovel(apiUrl: string, signal: AbortSignal, onProgress?: (receivedBytes: number) => void): Promise<ArrayBuffer> {
  const location = parseContentsUrl(apiUrl)
  if (!/\.txt$/i.test(location.path.at(-1) ?? '')) throw new Error('仅支持导入 TXT 文件。')
  await requirePublicRepository(location, signal)
  // 原始正文仍通过 GitHub API 获取，不把 Token 交给 download_url 或重定向目标。
  return githubRequest(contentsUrl(location), 'application/vnd.github.raw+json', signal, async (response) => {
    if (!onProgress || !response.body) {
      const buffer = await response.arrayBuffer()
      onProgress?.(buffer.byteLength)
      return buffer
    }
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let received = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.byteLength
      onProgress(received)
    }
    const bytes = new Uint8Array(received)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    return bytes.buffer
  })
}

export async function downloadGithubNovelCover(apiUrl: string, signal: AbortSignal): Promise<string | undefined> {
  try {
    const location = parseContentsUrl(apiUrl)
    const fileName = location.path.at(-1)
    if (!fileName || !/\.txt$/i.test(fileName)) return undefined
    const coverUrl = contentsUrl({ ...location, path: [...location.path.slice(0, -1), fileName.replace(/\.txt$/i, '.jpg')] })
    const buffer = await githubRequest(coverUrl, 'application/vnd.github.raw+json', signal, (response) => response.arrayBuffer())
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(new Blob([buffer], { type: 'image/jpeg' }))
    })
  } catch (error) {
    if (signal.aborted) throw error
    return undefined
  }
}
