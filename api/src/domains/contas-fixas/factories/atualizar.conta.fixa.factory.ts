import { AtualizarContaFixaController } from '@domains/contas-fixas/controllers'
import { ContaFixaRepository } from '@domains/contas-fixas/repository'
import { AtualizarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

import { makeGerarLancamentosDoMesInteractor } from './gerar.lancamentos.do.mes.factory'

export function makeAtualizarContaFixaController({ banco, agora }: Dependencias) {
  const interactor = new AtualizarContaFixaInteractor({
    contas: new ContaFixaRepository(banco),
    percentuais: new PercentualRepository(banco),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    presenter: new Presenter(),
    agora,
  })
  return new AtualizarContaFixaController({ interactor })
}
