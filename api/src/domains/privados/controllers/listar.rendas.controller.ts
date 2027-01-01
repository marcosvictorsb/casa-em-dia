import type { Request, Response } from 'express'
import type { ListarRendasControllerDependencies } from '@domains/privados/interfaces'

export class ListarRendasController {
  constructor(private params: ListarRendasControllerDependencies) {}

  async listar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.query.mes,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
