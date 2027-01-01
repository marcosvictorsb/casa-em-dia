import { CriarLancamentoController } from '@domains/lancamentos/controllers'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { CriarLancamentoInteractor } from '@domains/lancamentos/usecases'
import { PercentualRepositoryForaDeTransacao } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeCriarLancamentoController({ banco }: Dependencias) {
  const interactor = new CriarLancamentoInteractor({
    lancamentos: new LancamentoRepository(banco),
    percentuais: new PercentualRepositoryForaDeTransacao(banco),
    presenter: new Presenter(),
  })
  return new CriarLancamentoController({ interactor })
}
