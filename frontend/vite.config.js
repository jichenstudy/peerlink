import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react()
  ],
  server: {
    // 开发服务器配置
    historyApiFallback: {
      // 配置SPA回退，处理深层路由
      verbose: false,
      logger: console.log,
      rewrites: [
        { from: /^\/share.*$/, to: "/index.html" },
        { from: /^\/.*$/, to: "/index.html" }
      ]
    }
  }
})
