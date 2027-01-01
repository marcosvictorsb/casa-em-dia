import { Router } from 'express'
import {
  makeAtivarContaFixaController,
  makeAtualizarContaFixaController,
  makeCriarContaFixaController,
  makeListarContasFixasController,
} from '@domains/contas-fixas/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

export function rotasDeContasFixas(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const listar = makeListarContasFixasController(dependencias)
  const criar = makeCriarContaFixaController(dependencias)
  const atualizar = makeAtualizarContaFixaController(dependencias)
  const ativar = makeAtivarContaFixaController(dependencias)

  rotas.get('/contas-fixas', login, (req, res) => listar.listar(req, res))
  rotas.post('/contas-fixas', login, (req, res) => criar.criar(req, res))
  rotas.put('/contas-fixas/:id', login, (req, res) => atualizar.atualizar(req, res))
  rotas.put('/contas-fixas/:id/ativa', login, (req, res) => ativar.ativar(req, res))

  return rotas
}
