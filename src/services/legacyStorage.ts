function clearLegacyIndexedDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve()
        return
      }
      // deleteDatabase 在旧库不存在时不会创建空库。
      const request = indexedDB.deleteDatabase('localforage')
      request.onsuccess = () => resolve()
      request.onerror = () => reject(new Error('清理旧版数据库失败，请检查浏览器的存储权限后重试。'))
      request.onblocked = () => reject(new Error('旧版数据库正被其他页面占用，请关闭其他旧版站点页面后重试。'))
    } catch {
      reject(new Error('无法访问旧版数据库，请检查浏览器的存储权限后重试。'))
    }
  })
}

function isLegacyWorkHour(key: string, raw: string | null): boolean {
  const monthly = /^\d{4}\/(?:[1-9]|1[0-2])$/.test(key)
  const daily = /^(?:\d{4}[/.\-]\s*\d{1,2}[/.\-]\s*\d{1,2}|\d{1,2}[/.\-]\s*\d{1,2}[/.\-]\s*\d{4})\.?$/.test(key)
  if (key.startsWith('onedx:') || raw === null) return false
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false
    const record = value as Record<string, unknown>
    const fields = Object.keys(record)
    if (monthly) {
      return fields.length === 2 && typeof record.date === 'string' && !Number.isNaN(Date.parse(record.date))
        && (typeof record.work_hour === 'number' || typeof record.work_hour === 'string')
    }
    // 旧版日期键来自 toLocaleDateString，时间段既可能是时间戳，也可能是 Date 的 JSON 字符串。
    return fields.length === 3 && Array.isArray(record.time_range) && record.time_range.length === 2
      && record.time_range.every((time: unknown) => typeof time === 'number' || typeof time === 'string' || time === null)
      && (typeof record.account_time === 'number' || typeof record.account_time === 'string')
      && typeof record.need_calculate === 'boolean'
      && (daily || record.time_range.some((time: unknown) => (typeof time === 'number' || typeof time === 'string') && new Date(time).toLocaleDateString() === key))
  } catch {
    return false
  }
}

function clearLegacyLocalStorage(): void {
  try {
    const storage = window.localStorage
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index)
      if (key && (key.startsWith('localforage/') || isLegacyWorkHour(key, storage.getItem(key)))) storage.removeItem(key)
    }
  } catch {
    throw new Error('清理旧版本地存储失败，请检查浏览器的存储权限后重试。')
  }
}

export async function clearLegacyData(): Promise<void> {
  const errors: string[] = []
  for (const clear of [clearLegacyIndexedDb, clearLegacyLocalStorage]) {
    try {
      await clear()
    } catch (error) {
      errors.push(error instanceof Error ? error.message : '清理旧版数据失败，请重试。')
    }
  }
  // WebSQL 没有枚举/删除数据库的 API，探测会创建空库，交由浏览器站点数据管理处理。
  if (typeof (window as Window & { openDatabase?: unknown }).openDatabase === 'function') {
    errors.push('当前浏览器仍支持 WebSQL，无法在不新建空库的情况下确认旧版数据。若曾使用旧版 WebSQL，请在浏览器的站点数据管理中单独删除 localforage 数据库；新版数据无需删除。')
  }
  if (errors.length) throw new Error(errors.join(' '))
}
