import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  test: {
    include: ['{dominio,api,web}/src/**/*.test.ts'],
    // Os testes de integração compartilham um único banco de teste
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      // Pasta coverage/, ignorada pelo git
      reporter: ['text', 'html', 'json-summary'],
      include: ['{dominio,api,web}/src/**/*.{ts,vue}'],
      exclude: ['**/*.test.ts', 'api/src/gerado/**', 'api/src/testes/**', 'api/src/test/**'],
    },
  },
})
