import { randomUUID } from 'node:crypto'
import type { Request } from 'express'
import { criarTokens, opcoesDoCookie } from '@adapters/services/token.service'
import type { Banco } from '@infra/database/banco'
import { exigirLogin } from '@middlewares/login'

const DURACAO_SEGUNDOS = 7 * 24 * 60 * 60

export function criarSessao(segredoJwt: string, producao: boolean) {
  const tokens = criarTokens(segredoJwt)

  return {
    /** Registra a sessão no banco e devolve o cookie com o token. */
    async abrir(banco: Pick<Banco, 'sessao'>, usuarioId: number) {
      const id = randomUUID()
      const agora = Math.floor(Date.now() / 1000)
      const expira = agora + DURACAO_SEGUNDOS

      // Aproveita o login para limpar as sessões vencidas da própria pessoa
      await banco.sessao.deleteMany({ where: { usuarioId, expiraEm: { lte: new Date() } } })
      await banco.sessao.create({ data: { id, usuarioId, expiraEm: new Date(expira * 1000) } })

      const token = await tokens.assinar(id, usuarioId, agora, expira)
      const opcoes = { ...opcoesDoCookie(producao), maxAge: DURACAO_SEGUNDOS * 1000 }
      return { id, token, opcoes }
    },

    /** Invalida no servidor o token do pedido. Sem token válido, não há o que fazer. */
    async encerrar(banco: Banco, req: Request) {
      const dados = await tokens.ler(req)
      if (!dados) return
      await banco.sessao.deleteMany({ where: dados })
    },

    exigirLogin: (banco: Banco) => exigirLogin(banco, tokens),
  }
}
