import type { Request, Response } from 'express'
import type { ExcluirLancamentoControllerDependencies } from '@domains/lancamentos/interfaces'

export class ExcluirLancamentoController {
  constructor(private params: ExcluirLancamentoControllerDependencies) {}

  async excluir(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      id: req.params.id,
    })
    res.status(resposta.status).json(resposta.body)
  }
}
