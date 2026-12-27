import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from './gerado/prisma/client'

export function criarPrisma(url: string) {
  const { hostname, port, username, password, pathname } = new URL(url)
  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: hostname,
      port: Number(port || 3306),
      user: decodeURIComponent(username),
      password: decodeURIComponent(password),
      database: pathname.slice(1),
      // Necessário para o login do MySQL 8 sem TLS, em conexão local
      allowPublicKeyRetrieval: ['127.0.0.1', 'localhost'].includes(hostname),
    }),
  })
}

export type Banco = ReturnType<typeof criarPrisma>
