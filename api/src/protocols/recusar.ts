import type { Response } from 'express'

/** Responde 400 e devolve nulo, para a rota encerrar. */
export function recusar(res: Response, erro: string, campos?: string[]): null {
  res.status(400).json({ erro, campos })
  return null
}
