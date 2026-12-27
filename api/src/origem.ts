import type { RequestHandler } from 'express'

const SEM_ALTERACAO = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Proteção contra CSRF: quem altera dados precisa vir da própria tela. */
export function exigirOrigem(origens: string[]): RequestHandler {
  return (req, res, next) => {
    const origem = req.get('origin')
    if (SEM_ALTERACAO.has(req.method) || (origem && origens.includes(origem))) {
      next()
      return
    }
    res.status(403).json({ erro: 'Origem não permitida' })
  }
}
