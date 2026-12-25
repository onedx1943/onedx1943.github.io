import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { prepareOffline } from './composables/useOffline'
import './styles/tokens.css'
import './styles/global.css'

// 原生弹窗自动聚焦或回焦时，WebKit 可能仍匹配 :focus-visible。捕获阶段也能识别弹层内的操作。
document.addEventListener('pointerdown', () => {
  document.documentElement.toggleAttribute('data-pointer-input', true)
}, true)
document.addEventListener('keydown', event => {
  if (!event.metaKey && !event.ctrlKey && !event.altKey && event.key !== 'Shift') {
    document.documentElement.removeAttribute('data-pointer-input')
  }
}, true)

createApp(App).use(router).mount('#app')

if (import.meta.env.PROD) void prepareOffline()
