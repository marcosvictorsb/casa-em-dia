import type { ListarReservasInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IReservaRepository } from './default.interfaces'

export interface InputListarReservas {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  mes: unknown
}

export type ListarReservasInteractorDependencies = {
  reservas: IReservaRepository
  presenter: IPresenter
}

export type ListarReservasControllerDependencies = {
  interactor: Pick<ListarReservasInteractor, 'execute'>
}
