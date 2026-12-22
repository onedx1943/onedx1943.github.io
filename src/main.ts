import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { prepareOffline } from './composables/useOffline'
import './styles/tokens.css'
import './styles/global.css'

createApp(App).use(router).mount('#app')

if (import.meta.env.PROD) void prepareOffline()
