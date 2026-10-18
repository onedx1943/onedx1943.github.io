import { createRouter, createWebHashHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/app' },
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

router.afterEach((to) => {
  document.title = `${String(to.meta.title ?? '我的空间')} · onedx`
})
