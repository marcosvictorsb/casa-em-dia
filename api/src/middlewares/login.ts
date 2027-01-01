import type { RequestHandler } from 'express'
import type { Tokens } from '@adapters/services/token.service'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'

/** Só passa com token válido e sessão em vigor. O usuário vai em `res.locals`. */
export function exigirLogin(banco: Banco, tokens: Tokens): RequestHandler {
  return async (req, res, next) => {
    const dados = await tokens.ler(req)
    const sessao = dados
      ? await banco.sessao.findFirst({
          where: { ...dados, expiraEm: { gt: new Date() } },
          select: {
            usuario: {
              select: { id: true, casaId: true, papel: true, nome: true, email: true },
            },
          },
        })
      : null
    if (!dados || !sessao) {
      res.status(401).json({ erro: 'Faça login para continuar' })
      return
    }
    res.locals.usuario = sessao.usuario satisfies UsuarioLogado
    res.locals.sessaoId = dados.id
    next()
  }
}
