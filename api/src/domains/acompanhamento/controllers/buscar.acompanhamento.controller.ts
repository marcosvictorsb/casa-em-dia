import type { Request, Response } from 'express'
import type { BuscarAcompanhamentoControllerDependencies } from '@domains/acompanhamento/interfaces'

export class BuscarAcompanhamentoController {
  constructor(private params: BuscarAcompanhamentoControllerDependencies) {}

  async buscar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.query.mes,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
