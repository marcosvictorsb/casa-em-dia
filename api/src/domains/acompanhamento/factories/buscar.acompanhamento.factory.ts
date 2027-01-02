import { BuscarAcompanhamentoController } from '@domains/acompanhamento/controllers'
import { BuscarAcompanhamentoInteractor } from '@domains/acompanhamento/usecases'
import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { lancamentosDoMes } from '@domains/lancamentos/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import { RendaRepository, ReservaRepository } from '@domains/privados/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeBuscarAcompanhamentoController({ banco, agora }: Dependencias) {
  const lancamentos = new LancamentoRepository(banco)
  const interactor = new BuscarAcompanhamentoInteractor({
    percentuais: new PercentualRepository(banco),
    lancamentos: {
      doMes: (usuario, mes, percentualDono, mesAtual) =>
        lancamentosDoMes(lancamentos, usuario, mes, percentualDono, mesAtual),
    },
    rendas: new RendaRepository(banco),
    reservas: new ReservaRepository(banco),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    presenter: new Presenter(),
    agora,
  })
  return new BuscarAcompanhamentoController({ interactor })
}
