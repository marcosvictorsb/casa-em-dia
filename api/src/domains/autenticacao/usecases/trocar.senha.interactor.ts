import type {
  InputTrocarSenha,
  RespostaComSessao,
  TrocarSenhaInteractorDependencies,
} from '@domains/autenticacao/interfaces'
import { abrirSessao } from './abrir.sessao'
import { encerrarSessao } from './encerrar.sessao'

export class TrocarSenhaInteractor {
  constructor(private params: TrocarSenhaInteractorDependencies) {}

  async execute(input: InputTrocarSenha): Promise<RespostaComSessao> {
    const { usuarios, transacao, senhas, tokens, presenter } = this.params
    // O id vem do token. Um id no corpo é ignorado.
    const { id } = input.usuario
    const { senhaAtual, novaSenha } = input.troca
    const senhaHash = await usuarios.senhaHashDe(id)

    if (!(await senhas.confere(senhaHash, senhaAtual))) return this.recusar(input)

    const novoHash = await senhas.hash(novaSenha)
    const nova = await transacao.executar(async (repositorios) => {
      // Só troca se ninguém trocou desde a conferência
      if (!(await repositorios.usuarios.trocarSenha(id, senhaHash, novoHash))) return null
      await repositorios.sessoes.encerrarTodas(id)
      return abrirSessao(repositorios.sessoes, tokens, id)
    })
    if (!nova) return this.recusar(input)
    return { ...presenter.noContent(), token: nova.token }
  }

  // 400, e não 401: a tela trata 401 como sessão encerrada
  private async recusar({ token, tentativasRestantes }: InputTrocarSenha) {
    const { sessoes, tokens, presenter } = this.params
    if (tentativasRestantes > 0) return presenter.badRequest('Senha atual incorreta')
    // Última tentativa: aqui a sessão é mesmo encerrada
    await encerrarSessao(sessoes, tokens, token)
    return { ...presenter.unauthorized('Muitas tentativas. Entre novamente.'), token: null }
  }
}
