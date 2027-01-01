import type { Banco } from './banco'
import { repetirEmDeadlock } from './deadlock'
import type { Prisma } from '../../gerado/prisma/client'

/**
 * Transação com a linha da casa travada: pagamentos e mudanças de percentual da
 * mesma casa acontecem um de cada vez. `casaId` vem sempre do usuário do token.
 */
export function naCasaTravada<T>(
  banco: Banco,
  casaId: number,
  executar: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return repetirEmDeadlock(() =>
    banco.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM casas WHERE id = ${casaId} FOR UPDATE`
        return executar(tx)
      },
      { isolationLevel: 'ReadCommitted', maxWait: 10_000 },
    ),
  )
}
