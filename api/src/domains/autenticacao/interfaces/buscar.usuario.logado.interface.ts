import type { BuscarUsuarioLogadoInteractor } from '@domains/autenticacao/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

export interface InputBuscarUsuarioLogado {
  usuario: UsuarioLogado
}

export type BuscarUsuarioLogadoInteractorDependencies = {
  presenter: IPresenter
}

export type BuscarUsuarioLogadoControllerDependencies = {
  interactor: Pick<BuscarUsuarioLogadoInteractor, 'execute'>
}
