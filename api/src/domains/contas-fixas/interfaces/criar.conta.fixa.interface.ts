import type { CriarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IContaFixaRepository } from './default.interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

export interface InputCriarContaFixa {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type CriarContaFixaInteractorDependencies = {
  contas: IContaFixaRepository
  percentuais: IPercentualRepository
  presenter: IPresenter
  agora: () => Date
}

export type CriarContaFixaControllerDependencies = {
  interactor: Pick<CriarContaFixaInteractor, 'execute'>
}
