import { PercentualRepository } from '@domains/percentual/repository'
import type { RepositoriosDoAcerto } from '@domains/resumo/interfaces'
import { PagamentoRepository } from '@domains/resumo/repository'
import type { Prisma } from '../../../gerado/prisma/client'
// Vai para o domínio de lançamentos na tarefa 14.9
import { lancamentosDoMes } from '../../../lancamentos-do-mes'

/** Sobre a conexão normal ou a de uma transação em andamento. */
export function ligarRepositoriosDoAcerto(banco: Prisma.TransactionClient): RepositoriosDoAcerto {
  return {
    percentuais: new PercentualRepository(banco),
    lancamentos: {
      doMes: (usuario, mes, percentualDono, mesAtual) =>
        lancamentosDoMes(banco, usuario, mes, percentualDono, mesAtual),
    },
    pagamentos: new PagamentoRepository(banco),
  }
}
