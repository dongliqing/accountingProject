import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 后端接口前缀为 /account/api（见 backend/src/config/index.ts 的 API_PREFIX）
      '/account': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // 宝塔面板会在 dist 下生成 .user.ini，Vite 默认清空 dist 会导致 ENOTDIR 报错
    emptyOutDir: false,
  },
})
