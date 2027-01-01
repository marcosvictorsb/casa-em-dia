import type { ListarRendasInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IRendaRepository } from './default.interfaces'

export interface InputListarRendas {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  mes: unknown
}

export type ListarRendasInteractorDependencies = {
  rendas: IRendaRepository
  presenter: IPresenter
}

export type ListarRendasControllerDependencies = {
  interactor: Pick<ListarRendasInteractor, 'execute'>
}
