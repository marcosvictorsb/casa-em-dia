import { usuarioPublico } from '@domains/autenticacao/entity'
import type {
  EntrarInteractorDependencies,
  InputEntrar,
  RespostaComSessao,
} from '@domains/autenticacao/interfaces'
import { entrarSchema } from '@domains/autenticacao/schemas'
import { abrirSessao } from './abrir.sessao'
import { encerrarSessao } from './encerrar.sessao'

const INCORRETOS = 'E-mail ou senha incorretos'

export class EntrarInteractor {
  constructor(private params: EntrarInteractorDependencies) {}

  async execute({ corpo, tokenAnterior }: InputEntrar): Promise<RespostaComSessao> {
    const { usuarios, sessoes, senhas, tokens, hashFalso, presenter } = this.params
    const lido = entrarSchema.safeParse(corpo)
    if (!lido.success) return presenter.badRequest('Informe e-mail e senha')

    const usuario = await usuarios.porEmail(lido.data.email)
    const confere = await senhas.confere(usuario?.senhaHash ?? (await hashFalso), lido.data.senha)
    if (!usuario || !confere) return presenter.unauthorized(INCORRETOS)

    const { id, token } = await abrirSessao(sessoes, tokens, usuario.id)
    // A senha pode ter sido trocada enquanto a antiga era conferida
    const atual = await usuarios.porId(usuario.id)
    if (atual?.senhaHash !== usuario.senhaHash) {
      await sessoes.descartar(id)
      return presenter.unauthorized(INCORRETOS)
    }
    // O cookie anterior vai ser substituído: a sessão dele não fica para trás
    await encerrarSessao(sessoes, tokens, tokenAnterior)
    return { ...presenter.ok(usuarioPublico(usuario)), token }
  }
}
