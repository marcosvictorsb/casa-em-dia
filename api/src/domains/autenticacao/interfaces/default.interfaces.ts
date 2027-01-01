import type { Tokens } from '@adapters/services/token.service'
import type {
  ChaveDaSessao,
  NovoUsuario,
  SessaoEntity,
  UsuarioComSenha,
} from '@domains/autenticacao/entity'
import type { Dependencias, DependenciasDasRotas } from '@protocols/dependencias'
import type { HttpResponse } from '@protocols/http'
import type { UsuarioLogado } from '@shared/usuario'

export interface IUsuarioRepository {
  porEmail(email: string): Promise<UsuarioComSenha | null>
  porId(id: number): Promise<UsuarioComSenha | null>
  /** Falha se a conta não existe. */
  senhaHashDe(id: number): Promise<string>
  /** Falso se a senha já não é a de `hashAtual`. */
  trocarSenha(id: number, hashAtual: string, hashNovo: string): Promise<boolean>
  contar(): Promise<number>
  criarCasa(nome: string, usuarios: NovoUsuario[]): Promise<void>
}

export interface ISessaoRepository {
  /** Apaga as vencidas da pessoa e registra a nova. */
  abrir(sessao: SessaoEntity): Promise<void>
  usuarioEmVigor(chave: ChaveDaSessao): Promise<UsuarioLogado | null>
  encerrar(chave: ChaveDaSessao): Promise<void>
  /** Só para a sessão que o próprio pedido acabou de abrir. */
  descartar(id: string): Promise<void>
  encerrarTodas(usuarioId: number): Promise<void>
}

export interface RespostaComSessao extends HttpResponse {
  /** Token do cookie novo; `null` apaga o cookie; ausente não mexe nele. */
  token?: string | null
}

export interface DependenciasDaAutenticacao extends Dependencias {
  tokens: Tokens
  producao: boolean
}

export type DependenciasDasRotasDeAutenticacao = DependenciasDaAutenticacao & DependenciasDasRotas
