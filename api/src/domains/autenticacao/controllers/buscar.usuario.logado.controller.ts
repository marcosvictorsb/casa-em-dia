import type { Request, Response } from 'express'
import type { BuscarUsuarioLogadoControllerDependencies } from '@domains/autenticacao/interfaces'

export class BuscarUsuarioLogadoController {
  constructor(private params: BuscarUsuarioLogadoControllerDependencies) {}

  async buscar(_req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
    })
    res.status(resposta.status).json(resposta.body)
  }
}
