import type { NavigationFailure } from 'vue-router'

interface Opening {
  bookId: string
  ready: (loaded: boolean) => void
  transition: ViewTransition
}

let active: Opening | undefined

export function readerReady(bookId: string, loaded: boolean) {
  if (active?.bookId === bookId) active.ready(loaded)
}

export function cancelOpening() {
  active?.ready(false)
  active?.transition.skipTransition()
}

export function openBook(cover: HTMLElement, bookId: string, navigate: () => Promise<void | NavigationFailure>) {
  if (active) return
  const rect = cover.getBoundingClientRect()
  if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= window.innerHeight) {
    void navigate()
    return
  }

  const root = document.documentElement
  const scale = `scale(${rect.width / window.innerWidth}, ${rect.height / window.innerHeight})`
  root.style.setProperty('--book-origin', `translate(${rect.left}px, ${rect.top}px) ${scale}`)
  root.classList.add('opening-book')
  // 按视口尺寸捕获封面，避免把最近阅读里的小缩略图放大成模糊像素。
  const snapshot = cover.cloneNode(true) as HTMLElement
  snapshot.classList.add('opening-cover')
  document.body.append(snapshot)
  cover.style.visibility = 'hidden'

  // 只缩放快照，真实阅读器按最终尺寸分页和定位，等正文就绪再揭开封面。
  let ready!: Opening['ready']
  const loaded = new Promise<boolean>(resolve => { ready = resolve })
  const transition = document.startViewTransition(async () => {
    snapshot.remove()
    cover.style.removeProperty('visibility')
    if (await navigate() || !await loaded) transition.skipTransition()
  })
  active = { bookId, ready, transition }
  // 路由分包或本地书籍读取过慢时，直接显示原有加载界面。
  const timer = window.setTimeout(cancelOpening, 500)
  void transition.ready.then(() => window.clearTimeout(timer), () => window.clearTimeout(timer))
  function cleanup() {
    active = undefined
    ready(false)
    window.clearTimeout(timer)
    root.classList.remove('opening-book')
    root.style.removeProperty('--book-origin')
  }
  void transition.finished.then(cleanup, cleanup)
}
