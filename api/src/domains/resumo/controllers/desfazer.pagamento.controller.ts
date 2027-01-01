import type { Request, Response } from 'express'
import type { DesfazerPagamentoControllerDependencies } from '@domains/resumo/interfaces'

export class DesfazerPagamentoController {
  constructor(private params: DesfazerPagamentoControllerDependencies) {}

  async desfazer(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      id: req.params.id,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
