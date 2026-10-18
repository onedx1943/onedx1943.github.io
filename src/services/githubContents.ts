import { loadGithubToken } from './tokenStorage'

export const API_ORIGIN = 'https://api.github.com'

export interface ContentsLocation {
  owner: string
  repo: string
  path: string[]
  ref: string | null
}

export function contentsUrl(location: ContentsLocation): string {
  const segments = ['repos', location.owner, location.repo, 'contents', ...location.path]
  const url = new URL(`${API_ORIGIN}/${segments.map(encodeURIComponent).join('/')}`)
  if (location.ref !== null) url.searchParams.set('ref', location.ref)
  return url.href
}

export function parseContentsUrl(input: string): ContentsLocation {
  const invalid = new Error('请输入 https://api.github.com/repos/用户名/仓库名/contents/目录 格式的地址，仅支持可选的 ?ref=分支名 参数。')
  let url: URL
  try {
    if (/[\\\u0000-\u0020]/.test(input.trim())) throw invalid
    url = new URL(input.trim())
  } catch {
    throw invalid
  }
  if (url.origin !== API_ORIGIN || url.username || url.password || url.hash) throw invalid
  if ([...url.searchParams.keys()].some((key) => key !== 'ref') || url.searchParams.getAll('ref').length > 1) throw invalid
  const ref = url.searchParams.get('ref')
  if (ref !== null && (!ref.trim() || /[\u0000-\u001f\u007f]/.test(ref))) throw invalid

  let segments: string[]
  try {
    segments = url.pathname.replace(/\/$/, '').split('/').slice(1).map(decodeURIComponent)
  } catch {
    throw invalid
  }
  if (segments.length < 4 || segments[0] !== 'repos' || segments[3] !== 'contents') throw invalid
  const owner = segments[1]
  const repo = segments[2]
  if (!/^[a-zA-Z0-9-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) throw invalid
  if (segments.some((segment) => !segment || segment === '.' || segment === '..' || /[/\\\u0000-\u001f\u007f]/.test(segment))) throw invalid
  return { owner, repo, path: segments.slice(4), ref }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function githubRequest<T>(url: string, accept: string, signal: AbortSignal, useToken: boolean, read: (response: Response) => Promise<T>): Promise<T> {
  const target = new URL(url)
  if (target.origin !== API_ORIGIN || target.username || target.password || target.hash) throw new Error('只支持 GitHub API 地址。')
  const headers: Record<string, string> = { Accept: accept }
  if (useToken) {
    const token = loadGithubToken()
    if (!token.ok) throw new Error(token.error)
    if (token.value) headers.Authorization = `Bearer ${token.value}`
  }

  const request = new AbortController()
  const cancel = () => request.abort(signal.reason)
  signal.addEventListener('abort', cancel, { once: true })
  if (signal.aborted) cancel()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    request.abort()
  }, 30_000)
  try {
    const response = await fetch(url, { headers, signal: request.signal, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' })
    // 超时也覆盖正文读取，避免只收到响应头后一直占用导入弹窗。
    if (response.ok) return await read(response)
    if (response.status === 401) throw new Error('GitHub Token 无效或已过期，请在设置中更新或清除后重试。')
    if (response.status === 429 || (response.status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')))) {
      throw new Error('GitHub 请求频率已达限制，请稍后重试。公开仓库检查使用未登录的请求额度。')
    }
    if (response.status === 403) throw new Error('GitHub 拒绝访问，请检查 Token 权限，或稍后重试。')
    if (response.status === 404) throw new Error('仓库、目录或文件不存在，或不是可公开访问的资源。请检查地址和分支。')
    throw new Error(`GitHub 请求失败（${response.status}），请稍后重试。`)
  } catch (error) {
    if (signal.aborted) throw error
    if (timedOut) throw new Error('GitHub 请求超过 30 秒，请检查网络后重试。')
    if (error instanceof TypeError) throw new Error('无法连接 GitHub，或请求发生了重定向。请检查网络和目录地址后重试。')
    throw error
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new Error('GitHub 返回了无法识别的数据，请稍后重试。')
  }
}

export async function requirePublicRepository(location: ContentsLocation, signal: AbortSignal): Promise<void> {
  // 先用无凭据请求确认仓库公开，再允许 Contents 请求读取用户的 Token。
  const url = `${API_ORIGIN}/repos/${encodeURIComponent(location.owner)}/${encodeURIComponent(location.repo)}`
  const data = await githubRequest(url, 'application/vnd.github+json', signal, false, readJson)
  if (!isRecord(data) || typeof data.private !== 'boolean') throw new Error('无法确认仓库是否公开，请检查仓库地址。')
  if (data.private) throw new Error('只支持公开 GitHub 仓库。')
}

