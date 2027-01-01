import { ListarLancamentosController } from '@domains/lancamentos/controllers'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { ListarLancamentosInteractor } from '@domains/lancamentos/usecases'
import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeListarLancamentosController({ banco, agora }: Dependencias) {
  const interactor = new ListarLancamentosInteractor({
    lancamentos: new LancamentoRepository(banco),
    percentuais: new PercentualRepository(banco),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    presenter: new Presenter(),
    agora,
  })
  return new ListarLancamentosController({ interactor })
}
