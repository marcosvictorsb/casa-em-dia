import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const versao = readFileSync(new URL('../VERSAO', import.meta.url), 'utf8').trim()

export default defineConfig({
  define: { __VERSAO__: JSON.stringify(versao) },
  plugins: [vue(), tailwindcss()],
  server: { strictPort: true, proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? 3333}` } },
})
