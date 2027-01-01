import type { AtualizarReservaInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IReservaRepository } from './default.interfaces'

export interface InputAtualizarReserva {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  id: unknown
  corpo: unknown
}

export type AtualizarReservaInteractorDependencies = {
  reservas: IReservaRepository
  presenter: IPresenter
}

export type AtualizarReservaControllerDependencies = {
  interactor: Pick<AtualizarReservaInteractor, 'execute'>
}
