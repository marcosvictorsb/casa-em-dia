import type { Tokens } from '@adapters/services/token.service'
import type { SairInteractor } from '@domains/autenticacao/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ISessaoRepository } from './default.interfaces'

export interface InputSair {
  /** Token do cookie do pedido, se houver. */
  token: unknown
}

export type SairInteractorDependencies = {
  sessoes: ISessaoRepository
  tokens: Tokens
  presenter: IPresenter
}

export type SairControllerDependencies = {
  interactor: Pick<SairInteractor, 'execute'>
  producao: boolean
}
