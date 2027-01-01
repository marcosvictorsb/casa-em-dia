// Aviso de push do GitHub. A API não atualiza nada: só deixa um arquivo numa
// pasta compartilhada, e quem publica é o scripts/atualizar.sh, no servidor.
import express, { Router } from 'express'
import { makePedirAtualizacaoController } from '@domains/webhook-github/factories'
import type { ConfiguracaoDoWebhook } from '@domains/webhook-github/interfaces'
import { exigirAssinatura } from '@middlewares/assinatura'

export function rotasDoWebhookGithub(configuracao: ConfiguracaoDoWebhook) {
  const rotas = Router()
  const atualizacao = makePedirAtualizacaoController(configuracao)

  rotas.post(
    '/webhooks/github',
    exigirAssinatura,
    // A assinatura é sobre os bytes recebidos, por isso o corpo não é convertido
    express.raw({ type: 'application/json', limit: '5mb', inflate: false }),
    (req, res) => atualizacao.pedir(req, res),
  )

  return rotas
}
