import type { Request, Response } from 'express'
import type { CriarLancamentoControllerDependencies } from '@domains/lancamentos/interfaces'

export class CriarLancamentoController {
  constructor(private params: CriarLancamentoControllerDependencies) {}

  async criar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
