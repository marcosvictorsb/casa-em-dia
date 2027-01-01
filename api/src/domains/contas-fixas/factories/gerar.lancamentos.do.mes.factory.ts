import { GeracaoRepository } from '@domains/contas-fixas/repository'
import { GerarLancamentosDoMesInteractor } from '@domains/contas-fixas/usecases'
import { PercentualRepositoryForaDeTransacao } from '@domains/percentual/repository'
import type { Banco } from '@infra/database/banco'
import { criarTransacao } from '@infra/database/transacao'

/** Sem controller: a geração é usada por outros casos de uso, não tem endereço. */
export function makeGerarLancamentosDoMesInteractor(banco: Banco) {
  return new GerarLancamentosDoMesInteractor({
    contas: new GeracaoRepository(banco),
    percentuais: new PercentualRepositoryForaDeTransacao(banco),
    transacao: criarTransacao(banco, (tx) => ({ contas: new GeracaoRepository(tx) })),
  })
}
