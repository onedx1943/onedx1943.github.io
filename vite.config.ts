import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const offlineShell: Plugin = {
  name: 'onedx-offline-shell',
  apply: 'build',
  config() {
    // 版本号随页面脚本发布，缓存仍按实际资源内容更新。
    const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true })
    const commit = git.status === 0 ? git.stdout.slice(0, 7) : ''
    return { define: { 'import.meta.env.BUILD_COMMIT': JSON.stringify(commit) } }
  },
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      // dist 可能保留旧产物，只收集当次构建的站点文件和固定的主屏资源。
      const worker = readFileSync(new URL('./src/service-worker.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      const files = ['/manifest.webmanifest', '/icons/onedx-192.png', '/icons/onedx-512.png']
      for (const name of files) hash.update(readFileSync(new URL(`./public${name}`, import.meta.url)))
      for (const name of Object.keys(bundle).sort()) {
        if (name !== 'index.html' && !/^assets\/.*\.(js|css|png|jpe?g|svg|webp|woff2?)$/.test(name)) continue
        const item = bundle[name]
        hash.update(name).update(item.type === 'chunk' ? item.code : item.source)
        files.push(name === 'index.html' ? '/' : `/${name}`)
      }
      const revision = hash.digest('hex').slice(0, 16)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const revision = '${revision}'\nconst files = ${JSON.stringify(files)}\n${worker}`,
      })
    },
  },
}

export default defineConfig({
  plugins: [vue(), offlineShell],
  base: '/',
  build: {
    // 本地不自动批量删除产物；CI 每次从干净的工作区构建。
    emptyOutDir: false,
  },
  server: {
    host: '127.0.0.1',
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    strictPort: true,
  },
})
