import { Router } from 'express'
import {
  makeBuscarPercentualController,
  makeDefinirPercentualController,
} from '@domains/percentual/factories'
import type { DependenciasDasRotas } from '@protocols/dependencias'

export function rotasDePercentual(dependencias: DependenciasDasRotas) {
  const rotas = Router()
  const { login } = dependencias
  const buscar = makeBuscarPercentualController(dependencias)
  const definir = makeDefinirPercentualController(dependencias)

  rotas.get('/percentual', login, (req, res) => buscar.buscar(req, res))
  rotas.put('/percentual/:mes', login, (req, res) => definir.definir(req, res))

  return rotas
}
