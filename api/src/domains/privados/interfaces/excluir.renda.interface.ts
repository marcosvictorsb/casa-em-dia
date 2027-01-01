import type { ExcluirRendaInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IRendaRepository } from './default.interfaces'

export interface InputExcluirRenda {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  mes: unknown
}

export type ExcluirRendaInteractorDependencies = {
  rendas: IRendaRepository
  presenter: IPresenter
}

export type ExcluirRendaControllerDependencies = {
  interactor: Pick<ExcluirRendaInteractor, 'execute'>
}
