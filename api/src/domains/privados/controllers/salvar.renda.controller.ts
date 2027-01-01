import type { Request, Response } from 'express'
import type { SalvarRendaControllerDependencies } from '@domains/privados/interfaces'

export class SalvarRendaController {
  constructor(private params: SalvarRendaControllerDependencies) {}

  async salvar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      mes: req.params.mes,
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
