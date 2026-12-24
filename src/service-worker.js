// 构建时注入 revision、files。除主动刷新外，等旧页面关闭后再激活新版。
const prefix = 'onedx-shell-'
const cacheName = prefix + revision
const paths = new Set(files)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll(files.map((path) => new Request(path, { cache: 'reload' }))),
  ))
})

async function oldShells() {
  const names = await caches.keys()
  return names.filter((name) => name.startsWith(prefix) && name !== cacheName)
}

async function activate() {
  // 主动刷新只重载发起页，其他窗口仍可能按旧文件名加载页面。
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  if (windows.length <= 1) {
    await Promise.all((await oldShells()).map((name) => caches.delete(name)))
  }
  // 首次安装后，当前窗口也能在断网时打开尚未访问的懒加载页面。
  await self.clients.claim()
}

self.addEventListener('activate', (event) => event.waitUntil(activate()))

self.addEventListener('message', (event) => {
  if (event.data?.type === 'activate-shell') {
    event.waitUntil(self.skipWaiting())
    return
  }
  // 只核对当前版本的站点资源。浏览器可能在安装成功后回收部分缓存。
  if (event.data?.type !== 'check-shell' || !event.ports[0]) return
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName)
      const saved = new Set((await cache.keys()).map(request => new URL(request.url).pathname))
      const missing = files.filter(path => !saved.has(path))
      if (missing.length && event.data.retry) {
        await cache.addAll(missing.map(path => new Request(path, { cache: 'reload' })))
      }
      event.ports[0].postMessage({ ready: !missing.length || !!event.data.retry })
    } catch {
      event.ports[0].postMessage({ ready: false })
    }
  })())
})

async function loadPreviousAsset(request) {
  for (const name of await oldShells()) {
    const cached = await caches.match(request, { cacheName: name })
    if (cached) return cached
  }
  return fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('Authorization') || request.headers.has('Range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.search) return
  // 站点使用 hash 路由，不接管同域其他项目或用户内容。
  const path = url.pathname === '/index.html' ? '/' : url.pathname
  if (!paths.has(path)) {
    if (path.startsWith('/assets/')) event.respondWith(loadPreviousAsset(request))
    return
  }
  event.respondWith(caches.match(path, { cacheName }).then((cached) => cached ?? fetch(request)))
})
