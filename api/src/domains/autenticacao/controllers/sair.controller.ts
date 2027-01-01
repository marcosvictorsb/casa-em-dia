import type { Request, Response } from 'express'
import { COOKIE } from '@adapters/services/token.service'
import type { SairControllerDependencies } from '@domains/autenticacao/interfaces'
import { responderComSessao } from './responder.com.sessao'

export class SairController {
  constructor(private params: SairControllerDependencies) {}

  async sair(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({ token: req.cookies?.[COOKIE] })
    responderComSessao(res, resposta, this.params.producao)
  }
}
