import type { Request, Response } from 'express'
import type { ExcluirLancamentosLoteControllerDependencies } from '@domains/lancamentos/interfaces'

export class ExcluirLancamentosLoteController {
  constructor(private params: ExcluirLancamentosLoteControllerDependencies) {}

  async excluir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      corpo: req.body,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
