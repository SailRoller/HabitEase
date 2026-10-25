import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  base: './',
  server: {
    port: 3001,
    // Electron 主进程和 dev 脚本都硬编码 3001，端口被占用时必须报错而不是换端口
    strictPort: true,
    watch: {
      // 打包产物目录在项目内，构建时文件被占用会让 watcher 抛 EBUSY 直接崩溃 dev server
      ignored: ['**/release/**', '**/dist-electron/**', '**/node_modules/**']
    }
  }
})
