import { ListarContasFixasController } from '@domains/contas-fixas/controllers'
import { ContaFixaRepository } from '@domains/contas-fixas/repository'
import { ListarContasFixasInteractor } from '@domains/contas-fixas/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

import { makeGerarLancamentosDoMesInteractor } from './gerar.lancamentos.do.mes.factory'

export function makeListarContasFixasController({ banco, agora }: Dependencias) {
  const interactor = new ListarContasFixasInteractor({
    contas: new ContaFixaRepository(banco),
    percentuais: new PercentualRepository(banco),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    presenter: new Presenter(),
    agora,
  })
  return new ListarContasFixasController({ interactor })
}
