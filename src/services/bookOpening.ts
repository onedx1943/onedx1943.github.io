import type { NavigationFailure } from 'vue-router'

interface BookTransition {
  bookId: string
  direction: 'opening-book' | 'closing-book'
  ready: (loaded: boolean) => void
  transition: ViewTransition
}

let active: BookTransition | undefined

export function canAnimateBook() {
  return typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function readerReady(bookId: string, loaded: boolean) {
  if (active?.direction === 'opening-book' && active.bookId === bookId) active.ready(loaded)
}

export function shelfReady() {
  if (active?.direction === 'closing-book') active.ready(true)
}

function cancel() {
  active?.ready(false)
  active?.transition.skipTransition()
}

export function cancelOpening() {
  if (active?.direction === 'opening-book') cancel()
}

export function cancelClosing() {
  if (active?.direction === 'closing-book') cancel()
}

function positionCover(cover: HTMLElement | undefined) {
  if (!cover) return false
  const rect = cover.getBoundingClientRect()
  if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= window.innerHeight) return false

  const root = document.documentElement
  const scale = `scale(${rect.width / window.innerWidth}, ${rect.height / window.innerHeight})`
  root.style.setProperty('--book-origin', `translate(${rect.left}px, ${rect.top}px) ${scale}`)
  return true
}

function destinationCover(bookId: string) {
  // 最近阅读会改变书架排序，首页还可能同时有同一本书的两张封面。
  const covers = Array.from(document.querySelectorAll<HTMLElement>(`.book-cover[data-book-id="${CSS.escape(bookId)}"]`))
  const top = document.querySelector('.app-header')?.getBoundingClientRect().bottom ?? 0
  const nav = document.querySelector('.navigation')?.getBoundingClientRect()
  const bottom = nav && nav.top >= top ? nav.top : window.innerHeight
  const visible = covers.find(cover => {
    const rect = cover.getBoundingClientRect()
    return rect.top >= top && rect.bottom <= bottom
  })
  if (visible) return visible
  const cover = covers[0]
  cover?.scrollIntoView({ block: 'center', behavior: 'instant' })
  return cover
}

type Navigate = () => Promise<void | NavigationFailure>

export function openBook(cover: HTMLElement, bookId: string, navigate: Navigate) {
  if (!active) animateBook(bookId, navigate, cover)
}

export function closeBook(bookId: string) {
  if (active || !canAnimateBook() || !document.querySelector('.reader-cover')) return
  // 旧页面截取完就放行当前导航，书架渲染完成后再截取新页面。
  return new Promise<void>(proceed => animateBook(bookId, async () => proceed()))
}

function animateBook(bookId: string, navigate: Navigate, source?: HTMLElement) {
  const root = document.documentElement
  const direction = source ? 'opening-book' : 'closing-book'
  if (source && !positionCover(source)) {
    void navigate()
    return
  }
  root.classList.add(direction)
  // 按视口尺寸捕获封面，避免放大最近阅读里的小缩略图。
  const snapshot = source?.cloneNode(true) as HTMLElement | undefined
  if (snapshot && source) {
    snapshot.classList.add('opening-cover')
    document.body.append(snapshot)
    source.style.visibility = 'hidden'
  }
  let ready!: BookTransition['ready']
  const loaded = new Promise<boolean>(resolve => { ready = resolve })
  const transition = document.startViewTransition(async () => {
    snapshot?.remove()
    source?.style.removeProperty('visibility')
    const failure = await navigate()
    if (failure || !(await loaded)) return transition.skipTransition()
    if (!source && !positionCover(destinationCover(bookId))) transition.skipTransition()
  })
  active = { bookId, direction, ready, transition }
  // 路由分包或本地书籍读取过慢时，直接显示原有加载界面。
  const timer = window.setTimeout(cancel, 500)
  void transition.ready.then(() => window.clearTimeout(timer), () => ready(false))
  function cleanup() {
    active = undefined
    ready(false)
    window.clearTimeout(timer)
    root.classList.remove(direction)
    root.style.removeProperty('--book-origin')
  }
  void transition.finished.then(cleanup, cleanup)
}
