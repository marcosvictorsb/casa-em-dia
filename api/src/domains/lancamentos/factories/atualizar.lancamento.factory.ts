import { AtualizarLancamentoController } from '@domains/lancamentos/controllers'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { AtualizarLancamentoInteractor } from '@domains/lancamentos/usecases'
import { PercentualRepositoryForaDeTransacao } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeAtualizarLancamentoController({ banco }: Dependencias) {
  const interactor = new AtualizarLancamentoInteractor({
    lancamentos: new LancamentoRepository(banco),
    percentuais: new PercentualRepositoryForaDeTransacao(banco),
    presenter: new Presenter(),
  })
  return new AtualizarLancamentoController({ interactor })
}
