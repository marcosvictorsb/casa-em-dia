import type { AtualizarLancamentoInteractor } from '@domains/lancamentos/usecases'
import type { IPercentualRepositoryForaDeTransacao } from '@domains/percentual/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentoRepository } from './default.interfaces'

export interface InputAtualizarLancamento {
  usuario: UsuarioLogado
  /** Como chegaram no pedido: o interactor é quem valida. */
  id: unknown
  corpo: unknown
}

export type AtualizarLancamentoInteractorDependencies = {
  lancamentos: ILancamentoRepository
  percentuais: IPercentualRepositoryForaDeTransacao
  presenter: IPresenter
}

export type AtualizarLancamentoControllerDependencies = {
  interactor: Pick<AtualizarLancamentoInteractor, 'execute'>
}
