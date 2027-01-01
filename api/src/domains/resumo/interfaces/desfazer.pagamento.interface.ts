import type { DesfazerPagamentoInteractor } from '@domains/resumo/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IPagamentoRepository } from './default.interfaces'

export interface InputDesfazerPagamento {
  usuario: UsuarioLogado
  /** Como chegou na URL: o interactor é quem valida. */
  id: unknown
}

export type DesfazerPagamentoInteractorDependencies = {
  pagamentos: IPagamentoRepository
  presenter: IPresenter
}

export type DesfazerPagamentoControllerDependencies = {
  interactor: Pick<DesfazerPagamentoInteractor, 'execute'>
}
