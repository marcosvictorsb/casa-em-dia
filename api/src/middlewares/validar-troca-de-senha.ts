import type { RequestHandler } from 'express'
import { trocarSenhaSchema } from '@domains/autenticacao/schemas'

/** Fica antes do limite: senha nova inválida não gasta tentativa. */
export const validarTrocaDeSenha: RequestHandler = (req, res, next) => {
  const lido = trocarSenhaSchema.safeParse(req.body)
  if (!lido.success) {
    res.status(400).json({ erro: 'A nova senha precisa ter de 10 a 200 caracteres' })
    return
  }
  res.locals.troca = lido.data
  next()
}
