import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  define: { __VERSAO__: JSON.stringify('0.0.0-teste') },
  // Os mesmos apelidos de api/tsconfig.json
  resolve: {
    alias: [
      {
        find: /^@(adapters|configs|domains|infra|middlewares|protocols|shared)\//,
        replacement: `${fileURLToPath(new URL('./api/src', import.meta.url))}/$1/`,
      },
    ],
  },
  test: {
    include: ['{dominio,api,web}/src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    // Os testes de integração compartilham um único banco de teste
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      // Pasta coverage/, ignorada pelo git
      reporter: ['text', 'html', 'json-summary'],
      include: ['{dominio,api,web}/src/**/*.{ts,vue}'],
      exclude: ['**/*.test.ts', 'api/src/gerado/**', 'api/src/test/**'],
    },
  },
})
