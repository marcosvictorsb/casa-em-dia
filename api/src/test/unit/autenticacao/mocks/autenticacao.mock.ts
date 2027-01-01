import type { ISenhaService } from '@adapters/services/senha.service'
import type { Tokens } from '@adapters/services/token.service'
import type {
  ChaveDaSessao,
  NovoUsuario,
  SessaoEntity,
  UsuarioComSenha,
} from '@domains/autenticacao/entity'
import type { ISessaoRepository, IUsuarioRepository } from '@domains/autenticacao/interfaces'
import { dono, outra } from '../../../apoio/usuarios.mock'

/** Hash de mentira: `hash:<senha>`. */
export class SenhaServiceMock implements ISenhaService {
  conferidos: string[] = []

  async hash(senha: string) {
    return `hash:${senha}`
  }

  async confere(hash: string, senha: string) {
    this.conferidos.push(hash)
    return hash === `hash:${senha}`
  }
}

/** Token de mentira: `<usuarioId>|<id da sessão>`. */
export const tokensMock: Tokens = {
  async assinar(id, usuarioId) {
    return `${usuarioId}|${id}`
  },
  async ler(token) {
    if (typeof token !== 'string') return null
    const [usuarioId, id] = token.split('|')
    return id ? { id, usuarioId: Number(usuarioId) } : null
  },
}

export class UsuarioRepositoryMock implements IUsuarioRepository {
  contas: UsuarioComSenha[] = [
    { ...dono, senhaHash: 'hash:senha-ficticia-um' },
    { ...outra, senhaHash: 'hash:senha-ficticia-dois' },
  ]
  casas: { nome: string; usuarios: NovoUsuario[] }[] = []

  async porEmail(email: string) {
    return this.copia((u) => u.email === email)
  }

  async porId(id: number) {
    return this.copia((u) => u.id === id)
  }

  async senhaHashDe(id: number) {
    return this.contas.find((u) => u.id === id)!.senhaHash
  }

  async trocarSenha(id: number, hashAtual: string, hashNovo: string) {
    const conta = this.contas.find((u) => u.id === id && u.senhaHash === hashAtual)
    if (conta) conta.senhaHash = hashNovo
    return !!conta
  }

  async contar() {
    return this.contas.length
  }

  async criarCasa(nome: string, usuarios: NovoUsuario[]) {
    this.casas.push({ nome, usuarios })
  }

  private copia(filtro: (u: UsuarioComSenha) => boolean) {
    const conta = this.contas.find(filtro)
    return conta ? { ...conta } : null
  }
}

export class SessaoRepositoryMock implements ISessaoRepository {
  sessoes: Pick<SessaoEntity, 'id' | 'usuarioId'>[] = [
    { id: 'do-um', usuarioId: dono.id },
    { id: 'do-dois', usuarioId: outra.id },
  ]

  async abrir({ id, usuarioId }: SessaoEntity) {
    this.sessoes.push({ id, usuarioId })
  }

  async usuarioEmVigor() {
    return null
  }

  async encerrar({ id, usuarioId }: ChaveDaSessao) {
    this.sessoes = this.sessoes.filter((s) => s.id !== id || s.usuarioId !== usuarioId)
  }

  async descartar(id: string) {
    this.sessoes = this.sessoes.filter((s) => s.id !== id)
  }

  async encerrarTodas(usuarioId: number) {
    this.sessoes = this.sessoes.filter((s) => s.usuarioId !== usuarioId)
  }

  ids() {
    return this.sessoes.map((s) => s.id)
  }
}
