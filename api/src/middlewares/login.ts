import type { RequestHandler } from 'express'
import { COOKIE, type Tokens } from '@adapters/services/token.service'
import type { ISessaoRepository } from '@domains/autenticacao/interfaces'

/** Só passa com token válido e sessão em vigor. O usuário vai em `res.locals`. */
export function exigirLogin(
  sessoes: Pick<ISessaoRepository, 'usuarioEmVigor'>,
  tokens: Tokens,
): RequestHandler {
  return async (req, res, next) => {
    const dados = await tokens.ler(req.cookies?.[COOKIE])
    const usuario = dados ? await sessoes.usuarioEmVigor(dados) : null
    if (!dados || !usuario) {
      res.status(401).json({ erro: 'Faça login para continuar' })
      return
    }
    res.locals.usuario = usuario
    res.locals.sessaoId = dados.id
    next()
  }
}
