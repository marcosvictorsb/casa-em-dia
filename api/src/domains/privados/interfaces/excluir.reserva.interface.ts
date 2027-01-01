import type { ExcluirReservaInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IReservaRepository } from './default.interfaces'

export interface InputExcluirReserva {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  id: unknown
}

export type ExcluirReservaInteractorDependencies = {
  reservas: IReservaRepository
  presenter: IPresenter
}

export type ExcluirReservaControllerDependencies = {
  interactor: Pick<ExcluirReservaInteractor, 'execute'>
}
