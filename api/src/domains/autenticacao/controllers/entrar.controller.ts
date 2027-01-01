import type { Request, Response } from 'express'
import { COOKIE } from '@adapters/services/token.service'
import type { EntrarControllerDependencies } from '@domains/autenticacao/interfaces'
import { responderComSessao } from './responder.com.sessao'

export class EntrarController {
  constructor(private params: EntrarControllerDependencies) {}

  async entrar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      corpo: req.body,
      tokenAnterior: req.cookies?.[COOKIE],
    })
    responderComSessao(res, resposta, this.params.producao)
  }
}
