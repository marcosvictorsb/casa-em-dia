import type { Request, Response } from 'express'
import type { ListarContasFixasControllerDependencies } from '@domains/contas-fixas/interfaces'

export class ListarContasFixasController {
  constructor(private params: ListarContasFixasControllerDependencies) {}

  async listar(_req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
    })
    res.status(resposta.status).json(resposta.body)
  }
}
