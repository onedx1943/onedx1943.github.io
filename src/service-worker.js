// 构建时注入 revision、files。旧页面关闭后再激活新版本，避免打断阅读或播放。
const prefix = 'onedx-shell-'
const cacheName = prefix + revision
const paths = new Set(files)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll(files.map((path) => new Request(path, { cache: 'reload' }))),
  ))
})

async function activate() {
  const names = await caches.keys()
  const outdated = names.filter((name) => name.startsWith(prefix) && name !== cacheName)
  await Promise.all(outdated.map((name) => caches.delete(name)))
  // 首次安装后，当前窗口也能在断网时打开尚未访问的懒加载页面。
  await self.clients.claim()
}

self.addEventListener('activate', (event) => event.waitUntil(activate()))

// 只核对当前版本的站点资源。浏览器可能在安装成功后回收部分缓存。
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'check-shell' || !event.ports[0]) return
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName)
      const saved = new Set((await cache.keys()).map(request => new URL(request.url).pathname))
      const missing = files.filter(path => !saved.has(path))
      if (missing.length && event.data.retry) {
        await cache.addAll(missing.map(path => new Request(path, { cache: 'reload' })))
      }
      event.ports[0].postMessage({ revision, ready: !missing.length || !!event.data.retry })
    } catch {
      event.ports[0].postMessage({ ready: false })
    }
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('Authorization') || request.headers.has('Range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.search) return
  // 站点使用 hash 路由，不接管同域其他项目或用户内容。
  const path = url.pathname === '/index.html' ? '/' : url.pathname
  if (!paths.has(path)) return
  event.respondWith(caches.match(path, { cacheName }).then((cached) => cached ?? fetch(request)))
})
