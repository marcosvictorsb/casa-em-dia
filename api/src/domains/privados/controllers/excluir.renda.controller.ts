import type { Request, Response } from 'express'
import type { ExcluirRendaControllerDependencies } from '@domains/privados/interfaces'

export class ExcluirRendaController {
  constructor(private params: ExcluirRendaControllerDependencies) {}

  async excluir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.params.mes,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
