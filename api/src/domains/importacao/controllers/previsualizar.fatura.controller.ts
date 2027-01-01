import type { Request, Response } from 'express'
import type { PrevisualizarFaturaControllerDependencies } from '@domains/importacao/interfaces'

export class PrevisualizarFaturaController {
  constructor(private params: PrevisualizarFaturaControllerDependencies) {}

  async previsualizar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
