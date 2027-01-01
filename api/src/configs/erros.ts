import type { ErrorRequestHandler } from 'express'

/**
 * Última parada dos erros. A resposta não leva pilha nem detalhes, e o log leva só
 * o código ou o nome: a mensagem pode repetir o que foi enviado (senha, salário,
 * itens da fatura).
 */
export const tratarErro: ErrorRequestHandler = (erro, _req, res, next) => {
  if (res.headersSent) {
    next(erro)
    return
  }
  const status: number = erro?.status >= 400 && erro.status < 500 ? erro.status : 500
  if (status === 500) {
    const rotulo: string = res.locals.rotuloDoErro ?? 'Erro interno'
    console.error(`${rotulo} (${erro?.code ?? erro?.name ?? typeof erro})`)
  }
  res.status(status).json({ erro: status === 500 ? 'Erro interno' : 'Pedido inválido' })
}
