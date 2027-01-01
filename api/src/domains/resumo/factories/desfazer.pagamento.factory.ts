import { DesfazerPagamentoController } from '@domains/resumo/controllers'
import { PagamentoRepository } from '@domains/resumo/repository'
import { DesfazerPagamentoInteractor } from '@domains/resumo/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeDesfazerPagamentoController({ banco }: Dependencias) {
  const interactor = new DesfazerPagamentoInteractor({
    pagamentos: new PagamentoRepository(banco),
    presenter: new Presenter(),
  })
  return new DesfazerPagamentoController({ interactor })
}
