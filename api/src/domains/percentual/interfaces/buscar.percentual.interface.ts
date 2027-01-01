import type { BuscarPercentualInteractor } from '@domains/percentual/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IPercentualRepository } from './default.interfaces'

export interface InputBuscarPercentual {
  usuario: UsuarioLogado
  /** Como chegou na URL: o interactor é quem valida. */
  mes: unknown
}

export type BuscarPercentualInteractorDependencies = {
  percentuais: IPercentualRepository
  presenter: IPresenter
}

export type BuscarPercentualControllerDependencies = {
  interactor: Pick<BuscarPercentualInteractor, 'execute'>
}
