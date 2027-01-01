import type { Request, Response } from 'express'
import type { DefinirPercentualControllerDependencies } from '@domains/percentual/interfaces'

export class DefinirPercentualController {
  constructor(private params: DefinirPercentualControllerDependencies) {}

  async definir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.params.mes,
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
