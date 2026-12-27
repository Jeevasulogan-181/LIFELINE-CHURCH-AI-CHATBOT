import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import path from 'path'

// Admin app: http://localhost:5174 (separate from the public website on 5173).
// It reuses the website's packages, styles and UI components from ../src.
const API = `http://localhost:${process.env.API_PORT || 3002}`

export default defineConfig({
  root: __dirname,
  publicDir: path.resolve(__dirname, '../public'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../src'),
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss(path.resolve(__dirname, 'tailwind.config.ts')), autoprefixer()],
    },
  },
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: API, changeOrigin: true },
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../dist-admin'),
    emptyOutDir: true,
  },
})
