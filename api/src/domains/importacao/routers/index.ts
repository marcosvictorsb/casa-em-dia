import cookieParser from 'cookie-parser'
import express, { Router, type RequestHandler } from 'express'
import {
  makeImportarFaturaController,
  makePrevisualizarFaturaController,
} from '@domains/importacao/factories'
import { semConteudoNoLog } from '@middlewares/sem-conteudo-no-log'
import type { DependenciasDasRotas } from '@protocols/dependencias'

/** Importação da fatura do cartão. O arquivo não é guardado nem vai para o log. */
export function rotasDeImportacao(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const previsualizar = makePrevisualizarFaturaController(dependencias)
  const importar = makeImportarFaturaController(dependencias)
  // O corpo só é lido depois do login, com um limite maior que o das outras rotas
  const antes: RequestHandler[] = [
    cookieParser(),
    dependencias.login,
    express.json({ limit: '1mb' }),
  ]

  rotas.post('/importacoes/previa', ...antes, (req, res) => previsualizar.previsualizar(req, res))
  rotas.post('/importacoes', ...antes, (req, res) => importar.importar(req, res))

  rotas.use(semConteudoNoLog('Falha na importação'))
  return rotas
}
