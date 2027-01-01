import { Router } from 'express'
import {
  makeListarRendasController,
  makeSalvarRendaController,
  makeExcluirRendaController,
  makeListarReservasController,
  makeCriarReservaController,
  makeAtualizarReservaController,
  makeExcluirReservaController,
} from '@domains/privados/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

// Salário e reservas: privados. Cada um só alcança os próprios.
export function rotasPrivadas(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const listarRendas = makeListarRendasController(dependencias)
  const salvarRenda = makeSalvarRendaController(dependencias)
  const excluirRenda = makeExcluirRendaController(dependencias)
  const listarReservas = makeListarReservasController(dependencias)
  const criarReserva = makeCriarReservaController(dependencias)
  const atualizarReserva = makeAtualizarReservaController(dependencias)
  const excluirReserva = makeExcluirReservaController(dependencias)

  rotas.get('/rendas', login, (req, res) => listarRendas.listar(req, res))
  rotas.put('/rendas/:mes', login, (req, res) => salvarRenda.salvar(req, res))
  rotas.delete('/rendas/:mes', login, (req, res) => excluirRenda.excluir(req, res))
  rotas.get('/reservas', login, (req, res) => listarReservas.listar(req, res))
  rotas.post('/reservas', login, (req, res) => criarReserva.criar(req, res))
  rotas.put('/reservas/:id', login, (req, res) => atualizarReserva.atualizar(req, res))
  rotas.delete('/reservas/:id', login, (req, res) => excluirReserva.excluir(req, res))

  return rotas
}
