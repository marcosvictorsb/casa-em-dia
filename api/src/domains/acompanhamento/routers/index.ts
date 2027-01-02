import { Router } from 'express'
import { makeBuscarAcompanhamentoController } from '@domains/acompanhamento/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

export function rotasDeAcompanhamento(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const buscar = makeBuscarAcompanhamentoController(dependencias)

  rotas.get('/acompanhamento', login, (req, res) => buscar.buscar(req, res))

  return rotas
}
