export const GITHUB_TOKEN_STORAGE_KEY = 'onedx:v1:github-token'

type StorageResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

export function loadGithubToken(): StorageResult<string | null> {
  try {
    return { ok: true, value: localStorage.getItem(GITHUB_TOKEN_STORAGE_KEY) }
  } catch {
    return { ok: false, error: '无法读取浏览器存储，请检查浏览器的存储权限后重试。' }
  }
}

export function saveGithubToken(token: string): StorageResult<void> {
  try {
    localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, token)
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, error: '保存失败，浏览器存储可能不可用。输入内容仍保留在当前页面。' }
  }
}

export function clearGithubToken(): StorageResult<void> {
  try {
    localStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY)
    return { ok: true, value: undefined }
  } catch {
    return { ok: false, error: '清除失败，请检查浏览器的存储权限后重试。' }
  }
}
