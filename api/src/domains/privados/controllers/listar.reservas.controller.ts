import type { Request, Response } from 'express'
import type { ListarReservasControllerDependencies } from '@domains/privados/interfaces'

export class ListarReservasController {
  constructor(private params: ListarReservasControllerDependencies) {}

  async listar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.query.mes,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
