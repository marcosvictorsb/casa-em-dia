import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from '../../gerado/prisma/client'

export function criarPrisma(url: string) {
  const { hostname, port, username, password, pathname, searchParams } = new URL(url)
  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: hostname,
      port: Number(port || 3306),
      user: decodeURIComponent(username),
      password: decodeURIComponent(password),
      database: pathname.slice(1),
      // Necessário para o login do MySQL 8 sem TLS, em conexão local ou na rede
      // interna do compose de produção, que pede isso na própria URL
      allowPublicKeyRetrieval:
        ['127.0.0.1', 'localhost'].includes(hostname) ||
        searchParams.get('allowPublicKeyRetrieval') === 'true',
    }),
  })
}

export type Banco = ReturnType<typeof criarPrisma>
