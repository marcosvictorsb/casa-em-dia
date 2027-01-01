import type { ISenhaService } from '@adapters/services/senha.service'
import type { Tokens } from '@adapters/services/token.service'
import type { EntrarInteractor } from '@domains/autenticacao/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ISessaoRepository, IUsuarioRepository } from './default.interfaces'

export interface InputEntrar {
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
  /** Token do cookie que o pedido já trazia, se trazia. */
  tokenAnterior: unknown
}

export type EntrarInteractorDependencies = {
  usuarios: IUsuarioRepository
  sessoes: ISessaoRepository
  senhas: ISenhaService
  tokens: Tokens
  /** Usado quando o e-mail não existe, para a resposta levar o mesmo tempo. */
  hashFalso: Promise<string>
  presenter: IPresenter
}

export type EntrarControllerDependencies = {
  interactor: Pick<EntrarInteractor, 'execute'>
  producao: boolean
}
