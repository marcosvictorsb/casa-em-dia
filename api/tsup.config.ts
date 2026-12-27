import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/servidor.ts'],
  format: 'esm',
  clean: true,
  noExternal: ['@financeiro/dominio'],
})
