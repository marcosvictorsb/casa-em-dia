import { randomUUID } from 'node:crypto'
import type { Tokens } from '@adapters/services/token.service'
import { DURACAO_DA_SESSAO_SEGUNDOS } from '@domains/autenticacao/entity'
import type { ISessaoRepository } from '@domains/autenticacao/interfaces'

/** Registra a sessão no banco e devolve o token dela. */
export async function abrirSessao(sessoes: ISessaoRepository, tokens: Tokens, usuarioId: number) {
  const id = randomUUID()
  // Relógio real: o das dependências só define o mês
  const agora = Math.floor(Date.now() / 1000)
  const expira = agora + DURACAO_DA_SESSAO_SEGUNDOS

  await sessoes.abrir({ id, usuarioId, expiraEm: new Date(expira * 1000) })
  return { id, token: await tokens.assinar(id, usuarioId, agora, expira) }
}
