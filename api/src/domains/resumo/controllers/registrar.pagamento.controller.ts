import type { Request, Response } from 'express'
import type { RegistrarPagamentoControllerDependencies } from '@domains/resumo/interfaces'

export class RegistrarPagamentoController {
  constructor(private params: RegistrarPagamentoControllerDependencies) {}

  async registrar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
