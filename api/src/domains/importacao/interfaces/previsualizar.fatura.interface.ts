import type { PrevisualizarFaturaInteractor } from '@domains/importacao/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IImportacaoRepository } from './default.interfaces'

export interface InputPrevisualizarFatura {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type PrevisualizarFaturaInteractorDependencies = {
  importacoes: IImportacaoRepository
  percentuais: IPercentualRepository
  presenter: IPresenter
}

export type PrevisualizarFaturaControllerDependencies = {
  interactor: Pick<PrevisualizarFaturaInteractor, 'execute'>
}
