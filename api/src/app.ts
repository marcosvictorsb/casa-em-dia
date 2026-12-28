import cookieParser from 'cookie-parser'
import express, { type ErrorRequestHandler } from 'express'
import type { Banco } from './banco'
import { exigirOrigem } from './origem'
import { rotasDeContasFixas } from './rotas/contas-fixas'
import { rotasDeLancamentos } from './rotas/lancamentos'
import { rotasDeLeitura } from './rotas/leitura'
import { rotasDeLogin } from './rotas/login'
import { rotasDePercentual } from './rotas/percentual'
import { rotasPrivadas } from './rotas/privados'
import { rotasDeResumo } from './rotas/resumo'
import { criarSessao } from './sessao'

export interface Dependencias {
  banco: Banco
  segredoJwt: string
  origens: string[]
  producao: boolean
  /** Relógio que define o mês atual. Os testes passam uma data fixa. */
  agora?: () => Date
}

export function criarApp(dependencias: Dependencias) {
  const { banco, segredoJwt, origens, producao, agora = () => new Date() } = dependencias
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use(exigirOrigem(origens))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  const sessao = criarSessao(segredoJwt, producao)
  app.use('/api', rotasDeLogin(banco, sessao, producao))
  app.use('/api', rotasDeLeitura(banco, sessao))
  app.use('/api', rotasDeLancamentos(banco, sessao, agora))
  app.use('/api', rotasDeContasFixas(banco, sessao, agora))
  app.use('/api', rotasPrivadas(banco, sessao))
  app.use('/api', rotasDePercentual(banco, sessao, agora))
  app.use('/api', rotasDeResumo(banco, sessao, agora))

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
