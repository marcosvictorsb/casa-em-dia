import type { Request, Response } from 'express'
import type { CriarContaFixaControllerDependencies } from '@domains/contas-fixas/interfaces'

export class CriarContaFixaController {
  constructor(private params: CriarContaFixaControllerDependencies) {}

  async criar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
