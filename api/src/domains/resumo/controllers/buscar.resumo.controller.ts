import type { Request, Response } from 'express'
import type { BuscarResumoControllerDependencies } from '@domains/resumo/interfaces'

export class BuscarResumoController {
  constructor(private params: BuscarResumoControllerDependencies) {}

  async buscar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.query.mes,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
