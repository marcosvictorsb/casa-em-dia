import { defineConfig } from 'prisma/config'
import './src/configs/env'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Vazio permite `prisma generate` sem .env
  datasource: {
    url: process.env.DATABASE_URL ?? '',
    shadowDatabaseUrl: process.env.DATABASE_URL_SOMBRA,
  },
})
