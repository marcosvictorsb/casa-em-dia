import type { CriarReservaInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IReservaRepository } from './default.interfaces'

export interface InputCriarReserva {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type CriarReservaInteractorDependencies = {
  reservas: IReservaRepository
  presenter: IPresenter
}

export type CriarReservaControllerDependencies = {
  interactor: Pick<CriarReservaInteractor, 'execute'>
}
