import type { Tokens } from '@adapters/services/token.service'
import type { ISessaoRepository } from '@domains/autenticacao/interfaces'

/** Invalida no servidor o token do pedido. Sem token válido, não há o que fazer. */
export async function encerrarSessao(
  sessoes: ISessaoRepository,
  tokens: Tokens,
  token: unknown,
) {
  const chave = await tokens.ler(token)
  if (chave) await sessoes.encerrar(chave)
}
