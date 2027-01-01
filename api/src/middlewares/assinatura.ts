import type { RequestHandler } from 'express'
import { WebhookGithubEntity } from '@domains/webhook-github/entity'

/** Sem assinatura, o corpo nem é lido. Quem a confere é o interactor. */
export const exigirAssinatura: RequestHandler = (req, res, next) => {
  if (req.get(WebhookGithubEntity.CABECALHO_DA_ASSINATURA)) return next()
  res.status(401).json({ erro: 'Assinatura inválida' })
}
