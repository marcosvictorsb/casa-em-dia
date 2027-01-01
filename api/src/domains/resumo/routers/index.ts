import { Router } from 'express'
import {
  makeBuscarResumoController,
  makeDesfazerPagamentoController,
  makeRegistrarPagamentoController,
} from '@domains/resumo/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

export function rotasDeResumo(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const buscar = makeBuscarResumoController(dependencias)
  const registrar = makeRegistrarPagamentoController(dependencias)
  const desfazer = makeDesfazerPagamentoController(dependencias)

  rotas.get('/resumo', login, (req, res) => buscar.buscar(req, res))
  rotas.post('/acerto/pagamentos', login, (req, res) => registrar.registrar(req, res))
  rotas.delete('/acerto/pagamentos/:id', login, (req, res) => desfazer.desfazer(req, res))

  return rotas
}
