import type { ListarOpcoesInteractor } from '@domains/leitura/usecases'
import type { IPresenter } from '@protocols/presenter'

export type ListarOpcoesInteractorDependencies = {
  presenter: IPresenter
}

export type ListarOpcoesControllerDependencies = {
  interactor: Pick<ListarOpcoesInteractor, 'execute'>
}
