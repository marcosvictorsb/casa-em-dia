import type { Request, Response } from 'express'
import type { ExcluirReservaControllerDependencies } from '@domains/privados/interfaces'

export class ExcluirReservaController {
  constructor(private params: ExcluirReservaControllerDependencies) {}

  async excluir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      id: req.params.id,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
