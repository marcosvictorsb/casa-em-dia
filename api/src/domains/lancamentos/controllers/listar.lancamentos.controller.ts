import type { Request, Response } from 'express'
import type { ListarLancamentosControllerDependencies } from '@domains/lancamentos/interfaces'

export class ListarLancamentosController {
  constructor(private params: ListarLancamentosControllerDependencies) {}

  async listar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.query.mes,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
