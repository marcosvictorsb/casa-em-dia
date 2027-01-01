import { ExcluirLancamentoController } from '@domains/lancamentos/controllers'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { ExcluirLancamentoInteractor } from '@domains/lancamentos/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeExcluirLancamentoController({ banco }: Dependencias) {
  const interactor = new ExcluirLancamentoInteractor({
    lancamentos: new LancamentoRepository(banco),
    presenter: new Presenter(),
  })
  return new ExcluirLancamentoController({ interactor })
}
