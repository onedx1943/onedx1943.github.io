import { createRouter, createWebHashHistory, START_LOCATION, type RouteLocationRaw } from 'vue-router'
import { closeBook } from '../services/bookOpening'

const lastPageKey = 'onedx:v1:last-page'
const mainPages = ['home', 'novels', 'music', 'settings']

function startPage(): RouteLocationRaw {
  if (router.currentRoute.value !== START_LOCATION) return { name: 'home' }
  try {
    const page = JSON.parse(localStorage.getItem(lastPageKey) || 'null')
    if (mainPages.includes(page?.name)) return { name: page.name }
    if (page?.name === 'novel-reader' && typeof page.bookId === 'string' && page.bookId) {
      return router.resolve({ name: page.name, params: { bookId: page.bookId } }).path
    }
  } catch { /* 存储不可用或记录损坏时仍可启动。 */ }
  return { name: 'home' }
}

export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: startPage },
    {
      path: '/app',
      name: 'home',
      component: () => import('../pages/HomePage.vue'),
      meta: { title: '首页', breadcrumb: '我的空间' },
    },
    {
      path: '/app/novel',
      name: 'novels',
      component: () => import('../pages/NovelsPage.vue'),
      meta: { title: '小说', breadcrumb: '小说 / 我的书架' },
    },
    {
      path: '/app/novel/read/:bookId',
      name: 'novel-reader',
      component: () => import('../pages/NovelReaderPage.vue'),
      meta: { title: '阅读', breadcrumb: '小说 / 阅读' },
    },
    {
      path: '/app/music',
      name: 'music',
      component: () => import('../pages/MusicPage.vue'),
      meta: { title: '音乐', breadcrumb: '音乐 / 我的歌单' },
    },
    {
      path: '/app/settings',
      name: 'settings',
      component: () => import('../pages/SettingsPage.vue'),
      meta: { title: '设置', breadcrumb: '设置' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../pages/NotFoundPage.vue'),
      meta: { title: '页面未找到', breadcrumb: '页面未找到' },
    },
  ],
  scrollBehavior: (to, _from, savedPosition) => savedPosition ?? (to.hash ? { el: to.hash, top: 96 } : { top: 0 }),
})

router.beforeResolve((to, from) => {
  if (from.name === 'novel-reader' && (to.name === 'novels' || to.name === 'home')) {
    return closeBook(String(from.params.bookId))
  }
})

router.afterEach((to, _from, failure) => {
  if (failure) return
  document.title = `${String(to.meta.title ?? '我的空间')} · onedx`
  if (to.name !== 'novel-reader' && !mainPages.includes(String(to.name))) return
  // 手机可能直接结束后台进程，导航完成就保存，避免依赖退出事件。
  try {
    localStorage.setItem(lastPageKey, JSON.stringify({ name: to.name, bookId: to.params.bookId }))
  } catch { /* 页面记忆不可用时不阻断导航。 */ }
})
