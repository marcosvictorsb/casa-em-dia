import { AtivarContaFixaController } from '@domains/contas-fixas/controllers'
import { ContaFixaRepository, GeracaoRepository } from '@domains/contas-fixas/repository'
import { AtivarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import { criarTransacao } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

import { makeGerarLancamentosDoMesInteractor } from './gerar.lancamentos.do.mes.factory'

export function makeAtivarContaFixaController({ banco, agora }: Dependencias) {
  const interactor = new AtivarContaFixaInteractor({
    contas: new ContaFixaRepository(banco),
    percentuais: new PercentualRepository(banco),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    transacao: criarTransacao(banco, (tx) => ({ geracao: new GeracaoRepository(tx) })),
    presenter: new Presenter(),
    agora,
  })
  return new AtivarContaFixaController({ interactor })
}
