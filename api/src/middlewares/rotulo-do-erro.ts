import type { ErrorRequestHandler } from 'express'

/** Diz ao log do erro 500 de que área ele veio. */
export const rotuloDoErro =
  (rotulo: string): ErrorRequestHandler =>
  (erro, _req, res, next) => {
    res.locals.rotuloDoErro = rotulo
    next(erro)
  }
