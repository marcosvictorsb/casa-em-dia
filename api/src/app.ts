import { criarTokens } from '@adapters/services/token.service'
import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import { makeExigirLogin } from '@domains/autenticacao/factories'
import { rotasDeAutenticacao } from '@domains/autenticacao/routers'
import { rotasDeContasFixas } from '@domains/contas-fixas/routers'
import { rotasDeImportacao } from '@domains/importacao/routers'
import { rotasDeLancamentos } from '@domains/lancamentos/routers'
import { rotasDeLeitura } from '@domains/leitura/routers'
import { rotasDePercentual } from '@domains/percentual/routers'
import { rotasPrivadas } from '@domains/privados/routers'
import { rotasDeResumo } from '@domains/resumo/routers'
import { rotasDoWebhookGithub } from '@domains/webhook-github/routers'
import type { Banco } from '@infra/database/banco'
import { exigirOrigem } from '@middlewares/origem'
import { cabecalhosDeSeguranca, servirTelas } from '@configs/web'

export interface Dependencias {
  banco: Banco
  segredoJwt: string
  origens: string[]
  producao: boolean
  /** Pasta das telas compiladas. Só em produção; no desenvolvimento o Vite as serve. */
  pastaWeb?: string
  /** Webhook do GitHub. Sem o segredo e a pasta de avisos, a rota não existe. */
  segredoGithub?: string
  pastaAvisos?: string
  /** Relógio que define o mês atual. Os testes passam uma data fixa. */
  agora?: () => Date
}

export function criarApp(dependencias: Dependencias) {
  const {
    banco,
    segredoJwt,
    origens,
    producao,
    pastaWeb,
    segredoGithub,
    pastaAvisos,
    agora = () => new Date(),
  } = dependencias
  const app = express()
  app.disable('x-powered-by')
  if (producao) app.use(cabecalhosDeSeguranca)
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  // Antes da checagem de origem, que o GitHub não envia: aqui quem prova é a assinatura
  if (segredoGithub && pastaAvisos) {
    app.use('/api', rotasDoWebhookGithub({ segredo: segredoGithub, pastaAvisos }))
  }
  app.use(exigirOrigem(origens))
  const tokens = criarTokens(segredoJwt)
  const login = makeExigirLogin(banco, tokens)
  // Antes do limite geral: a fatura é maior que os outros pedidos
  app.use('/api', rotasDeImportacao({ banco, agora, login }))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api', rotasDeAutenticacao({ banco, agora, login, tokens, producao }))
  app.use('/api', rotasDeLeitura({ banco, agora, login }))
  app.use('/api', rotasDeLancamentos({ banco, agora, login }))
  app.use('/api', rotasDeContasFixas({ banco, agora, login }))
  app.use('/api', rotasPrivadas({ banco, agora, login }))
  app.use('/api', rotasDePercentual({ banco, agora, login }))
  app.use('/api', rotasDeResumo({ banco, agora, login }))
  if (pastaWeb) app.use(servirTelas(pastaWeb))

  app.use(tratarErro)
  return app
}

// Sem pilha nem detalhes na resposta. O log não leva o corpo, que pode ter senha.
const tratarErro: ErrorRequestHandler = (erro, _req, res, next) => {
  if (res.headersSent) {
    next(erro)
    return
  }
  const status: number = erro.status >= 400 && erro.status < 500 ? erro.status : 500
  if (status === 500) console.error(erro.message)
  res.status(status).json({ erro: status === 500 ? 'Erro interno' : 'Pedido inválido' })
}
