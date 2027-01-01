import type { CriarLancamentoInteractor } from '@domains/lancamentos/usecases'
import type { IPercentualRepositoryForaDeTransacao } from '@domains/percentual/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentoRepository } from './default.interfaces'

export interface InputCriarLancamento {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type CriarLancamentoInteractorDependencies = {
  lancamentos: ILancamentoRepository
  percentuais: IPercentualRepositoryForaDeTransacao
  presenter: IPresenter
}

export type CriarLancamentoControllerDependencies = {
  interactor: Pick<CriarLancamentoInteractor, 'execute'>
}
