import type { ErrorRequestHandler } from 'express'

/**
 * A mensagem de um erro do banco pode repetir o que foi enviado (os itens da
 * fatura). Segue só o código. Erros com status são de pedido inválido.
 */
export const semConteudoNoLog =
  (mensagem: string): ErrorRequestHandler =>
  (erro, _req, _res, next) => {
    next(erro.status ? erro : new Error(`${mensagem} (${erro.code ?? erro.name})`))
  }
