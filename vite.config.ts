import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Public website: http://localhost:5173
// API server (server/): http://localhost:3002 — override with API_PORT
const API = `http://localhost:${process.env.API_PORT || 3002}`

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // During dev: any /api/* request is forwarded to the Express server
      '/api': { target: API, changeOrigin: true },
    },
  },
})
