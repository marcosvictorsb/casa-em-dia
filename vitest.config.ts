import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  test: {
    include: ['{dominio,api,web}/src/**/*.test.ts'],
    // Os testes de integração compartilham um único banco de teste
    fileParallelism: false,
  },
})
