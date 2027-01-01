import type { ImportarFaturaInteractor } from '@domains/importacao/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacaoDaCasa } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { IImportacaoRepository } from './default.interfaces'

export interface InputImportarFatura {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type RepositoriosDaImportacao = {
  importacoes: IImportacaoRepository
  percentuais: IPercentualRepository
}

export type ImportarFaturaInteractorDependencies = {
  percentuais: IPercentualRepository
  transacao: ITransacaoDaCasa<RepositoriosDaImportacao>
  presenter: IPresenter
}

export type ImportarFaturaControllerDependencies = {
  interactor: Pick<ImportarFaturaInteractor, 'execute'>
}
