import type {
  InputSair,
  RespostaComSessao,
  SairInteractorDependencies,
} from '@domains/autenticacao/interfaces'
import { encerrarSessao } from './encerrar.sessao'

export class SairInteractor {
  constructor(private params: SairInteractorDependencies) {}

  async execute({ token }: InputSair): Promise<RespostaComSessao> {
    const { sessoes, tokens, presenter } = this.params
    await encerrarSessao(sessoes, tokens, token)
    return { ...presenter.noContent(), token: null }
  }
}
