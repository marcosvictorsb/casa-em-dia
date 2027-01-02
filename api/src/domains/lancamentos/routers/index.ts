import { Router } from 'express'
import {
  makeAtualizarLancamentoController,
  makeCriarLancamentoController,
  makeExcluirLancamentoController,
  makeExcluirLancamentosLoteController,
  makeListarLancamentosController,
  makeTornarContaFixaController,
} from '@domains/lancamentos/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

export function rotasDeLancamentos(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const listar = makeListarLancamentosController(dependencias)
  const criar = makeCriarLancamentoController(dependencias)
  const excluirLote = makeExcluirLancamentosLoteController(dependencias)
  const atualizar = makeAtualizarLancamentoController(dependencias)
  const excluir = makeExcluirLancamentoController(dependencias)
  const tornarContaFixa = makeTornarContaFixaController(dependencias)

  rotas.get('/lancamentos', login, (req, res) => listar.listar(req, res))
  rotas.post('/lancamentos', login, (req, res) => criar.criar(req, res))
  rotas.post('/lancamentos/excluir', login, (req, res) => excluirLote.excluir(req, res))
  rotas.post('/lancamentos/:id/conta-fixa', login, (req, res) =>
    tornarContaFixa.tornar(req, res),
  )
  rotas.put('/lancamentos/:id', login, (req, res) => atualizar.atualizar(req, res))
  rotas.delete('/lancamentos/:id', login, (req, res) => excluir.excluir(req, res))

  return rotas
}
