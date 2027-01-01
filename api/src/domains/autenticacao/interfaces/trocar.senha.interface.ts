import type { ISenhaService } from '@adapters/services/senha.service'
import type { Tokens } from '@adapters/services/token.service'
import type { TrocaDeSenha } from '@domains/autenticacao/schemas'
import type { TrocarSenhaInteractor } from '@domains/autenticacao/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacao } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { ISessaoRepository, IUsuarioRepository } from './default.interfaces'

export interface InputTrocarSenha {
  usuario: UsuarioLogado
  /** Já validada pelo middleware, que roda antes do limite de tentativas. */
  troca: TrocaDeSenha
  token: unknown
  /** Quantas falhas o limite ainda aceita nesta sessão. */
  tentativasRestantes: number
}

export type TrocarSenhaInteractorDependencies = {
  usuarios: IUsuarioRepository
  sessoes: ISessaoRepository
  transacao: ITransacao<{ usuarios: IUsuarioRepository; sessoes: ISessaoRepository }>
  senhas: ISenhaService
  tokens: Tokens
  presenter: IPresenter
}

export type TrocarSenhaControllerDependencies = {
  interactor: Pick<TrocarSenhaInteractor, 'execute'>
  producao: boolean
}
