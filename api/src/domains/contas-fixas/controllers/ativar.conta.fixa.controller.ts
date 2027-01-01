import type { Request, Response } from 'express'
import type { AtivarContaFixaControllerDependencies } from '@domains/contas-fixas/interfaces'

export class AtivarContaFixaController {
  constructor(private params: AtivarContaFixaControllerDependencies) {}

  async ativar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      id: req.params.id,
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
