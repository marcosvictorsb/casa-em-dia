import type { Request, Response } from 'express'
import type { CriarReservaControllerDependencies } from '@domains/privados/interfaces'

export class CriarReservaController {
  constructor(private params: CriarReservaControllerDependencies) {}

  async criar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
