import type { Response } from 'express'
import { COOKIE, opcoesDoCookie } from '@adapters/services/token.service'
import { DURACAO_DA_SESSAO_SEGUNDOS } from '@domains/autenticacao/entity'
import type { RespostaComSessao } from '@domains/autenticacao/interfaces'

/** Grava ou apaga o cookie, quando o caso de uso pede, e responde. */
export function responderComSessao(
  res: Response,
  { status, body, token }: RespostaComSessao,
  producao: boolean,
) {
  if (token === null) res.clearCookie(COOKIE, opcoesDoCookie(producao))
  else if (token !== undefined) {
    const maxAge = DURACAO_DA_SESSAO_SEGUNDOS * 1000
    res.cookie(COOKIE, token, { ...opcoesDoCookie(producao), maxAge })
  }
  res.status(status).json(body)
}
