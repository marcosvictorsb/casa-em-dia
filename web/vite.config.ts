import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: { strictPort: true, proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? 3333}` } },
})
