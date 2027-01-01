import type { Request, Response } from 'express'
import { WebhookGithubEntity } from '@domains/webhook-github/entity'
import type { PedirAtualizacaoControllerDependencies } from '@domains/webhook-github/interfaces'

export class PedirAtualizacaoController {
  constructor(private params: PedirAtualizacaoControllerDependencies) {}

  async pedir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      corpo: req.body,
      assinatura: req.get(WebhookGithubEntity.CABECALHO_DA_ASSINATURA),
      evento: req.get(WebhookGithubEntity.CABECALHO_DO_EVENTO),
    })
    res.status(resposta.status).json(resposta.body)
  }
}
