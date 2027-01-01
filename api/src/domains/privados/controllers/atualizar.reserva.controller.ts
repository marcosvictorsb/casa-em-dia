import type { Request, Response } from 'express'
import type { AtualizarReservaControllerDependencies } from '@domains/privados/interfaces'

export class AtualizarReservaController {
  constructor(private params: AtualizarReservaControllerDependencies) {}

  async atualizar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      id: req.params.id,
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
