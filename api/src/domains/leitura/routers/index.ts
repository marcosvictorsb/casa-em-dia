import { Router } from 'express'
import {
  makeListarOpcoesController,
  makeListarPessoasController,
} from '@domains/leitura/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

export function rotasDeLeitura(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const pessoas = makeListarPessoasController(dependencias)
  const opcoes = makeListarOpcoesController()

  rotas.get('/pessoas', login, (req, res) => pessoas.listar(req, res))
  rotas.get('/opcoes', login, (req, res) => opcoes.listar(req, res))

  return rotas
}
