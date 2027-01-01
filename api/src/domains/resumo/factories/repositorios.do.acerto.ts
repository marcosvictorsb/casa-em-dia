import { LancamentoRepository } from '@domains/lancamentos/repository'
import { lancamentosDoMes } from '@domains/lancamentos/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import type { RepositoriosDoAcerto } from '@domains/resumo/interfaces'
import { PagamentoRepository } from '@domains/resumo/repository'
import type { Prisma } from '../../../gerado/prisma/client'

/** Sobre a conexão normal ou a de uma transação em andamento. */
export function ligarRepositoriosDoAcerto(banco: Prisma.TransactionClient): RepositoriosDoAcerto {
  const lancamentos = new LancamentoRepository(banco)
  return {
    percentuais: new PercentualRepository(banco),
    lancamentos: {
      doMes: (usuario, mes, percentualDono, mesAtual) =>
        lancamentosDoMes(lancamentos, usuario, mes, percentualDono, mesAtual),
    },
    pagamentos: new PagamentoRepository(banco),
  }
}
