import type { Request, Response } from 'express'
import type { ListarPessoasControllerDependencies } from '@domains/leitura/interfaces'

export class ListarPessoasController {
  constructor(private params: ListarPessoasControllerDependencies) {}

  async listar(_req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
    })
    res.status(resposta.status).json(resposta.body)
  }
}
