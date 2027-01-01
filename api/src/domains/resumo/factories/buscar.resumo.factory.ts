import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import { RendaRepository, ReservaRepository } from '@domains/privados/repository'
import { BuscarResumoController } from '@domains/resumo/controllers'
import { BuscarResumoInteractor } from '@domains/resumo/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'
import { ligarRepositoriosDoAcerto } from './repositorios.do.acerto'

export function makeBuscarResumoController({ banco, agora }: Dependencias) {
  const interactor = new BuscarResumoInteractor({
    ...ligarRepositoriosDoAcerto(banco),
    rendas: new RendaRepository(banco),
    reservas: new ReservaRepository(banco),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    presenter: new Presenter(),
    agora,
  })
  return new BuscarResumoController({ interactor })
}
