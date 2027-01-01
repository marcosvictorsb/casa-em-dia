import type { Request, Response } from 'express'
import type { AugmentedRequest } from 'express-rate-limit'
import { COOKIE } from '@adapters/services/token.service'
import type { TrocarSenhaControllerDependencies } from '@domains/autenticacao/interfaces'
import { responderComSessao } from './responder.com.sessao'

export class TrocarSenhaController {
  constructor(private params: TrocarSenhaControllerDependencies) {}

  async trocar(req: Request, res: Response) {
    const resposta = await this.params.interactor.execute({
      usuario: res.locals.usuario, // vem do token, nunca da tela
      troca: res.locals.troca,
      token: req.cookies?.[COOKIE],
      tentativasRestantes: (req as unknown as AugmentedRequest).rateLimit!.remaining,
    })
    responderComSessao(res, resposta, this.params.producao)
  }
}
