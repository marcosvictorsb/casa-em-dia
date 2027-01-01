import { Router } from 'express'
import {
  makeBuscarUsuarioLogadoController,
  makeEntrarController,
  makeSairController,
  makeTrocarSenhaController,
} from '@domains/autenticacao/factories'
import type { DependenciasDasRotasDeAutenticacao } from '@domains/autenticacao/interfaces'
import { criarLimitesDeTentativas } from '@middlewares/limite-de-tentativas'
import { validarTrocaDeSenha } from '@middlewares/validar-troca-de-senha'

export function rotasDeAutenticacao(dependencias: DependenciasDasRotasDeAutenticacao) {
  const rotas = Router()
  const { login } = dependencias
  const { porIp, porEmail, porSessao } = criarLimitesDeTentativas()
  const entrar = makeEntrarController(dependencias)
  const sair = makeSairController(dependencias)
  const trocarSenha = makeTrocarSenhaController(dependencias)
  const eu = makeBuscarUsuarioLogadoController()

  rotas.post('/login', porEmail, porIp, (req, res) => entrar.entrar(req, res))
  rotas.post('/logout', (req, res) => sair.sair(req, res))
  rotas.post('/senha', login, validarTrocaDeSenha, porSessao, (req, res) =>
    trocarSenha.trocar(req, res),
  )
  rotas.get('/eu', login, (req, res) => eu.buscar(req, res))

  return rotas
}
