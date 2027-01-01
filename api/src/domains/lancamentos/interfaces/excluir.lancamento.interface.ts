import type { ExcluirLancamentoInteractor } from '@domains/lancamentos/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentoRepository } from './default.interfaces'

export interface InputExcluirLancamento {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  id: unknown
}

export type ExcluirLancamentoInteractorDependencies = {
  lancamentos: ILancamentoRepository
  presenter: IPresenter
}

export type ExcluirLancamentoControllerDependencies = {
  interactor: Pick<ExcluirLancamentoInteractor, 'execute'>
}
