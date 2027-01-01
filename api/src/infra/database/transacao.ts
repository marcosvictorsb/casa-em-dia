import type { Prisma } from '../../gerado/prisma/client'
import type { ITransacaoDaCasa } from '@protocols/transacao'
import type { Banco } from './banco'
import { naCasaTravada } from './casa-travada'

/** `ligar` cria os repositories sobre o cliente da transação. */
export function criarTransacaoDaCasa<Repositorios>(
  banco: Banco,
  ligar: (tx: Prisma.TransactionClient) => Repositorios,
): ITransacaoDaCasa<Repositorios> {
  return {
    executar: (casaId, bloco) => naCasaTravada(banco, casaId, (tx) => bloco(ligar(tx))),
  }
}
