import type { Request, Response } from 'express'
import type { ListarOpcoesControllerDependencies } from '@domains/leitura/interfaces'

export class ListarOpcoesController {
  constructor(private params: ListarOpcoesControllerDependencies) {}

  async listar(_req: Request, res: Response) {
    const resposta = await this.params.interactor.execute()
    res.status(resposta.status).json(resposta.body)
  }
}
