import type { Prisma } from '../../gerado/prisma/client'
import type { ITransacao, ITransacaoDaCasa } from '@protocols/transacao'
import type { Banco } from './banco'
import { naCasaTravada } from './casa-travada'
import { repetirEmDeadlock } from './deadlock'

/** `ligar` cria os repositories sobre o cliente da transação. */
export function criarTransacaoDaCasa<Repositorios>(
  banco: Banco,
  ligar: (tx: Prisma.TransactionClient) => Repositorios,
): ITransacaoDaCasa<Repositorios> {
  return {
    executar: (casaId, bloco) => naCasaTravada(banco, casaId, (tx) => bloco(ligar(tx))),
  }
}

export function criarTransacao<Repositorios>(
  banco: Banco,
  ligar: (tx: Prisma.TransactionClient) => Repositorios,
): ITransacao<Repositorios> {
  return {
    executar: (bloco) =>
      repetirEmDeadlock(() =>
        banco.$transaction((tx) => bloco(ligar(tx)), {
          isolationLevel: 'ReadCommitted',
          maxWait: 10_000,
        }),
      ),
  }
}

/** Sem travar a casa, no isolamento padrão do banco. Repete em deadlock. */
export function criarTransacaoPadrao<Repositorios>(
  banco: Banco,
  ligar: (tx: Prisma.TransactionClient) => Repositorios,
): ITransacao<Repositorios> {
  return {
    executar: (bloco) => repetirEmDeadlock(() => banco.$transaction((tx) => bloco(ligar(tx)))),
  }
}
