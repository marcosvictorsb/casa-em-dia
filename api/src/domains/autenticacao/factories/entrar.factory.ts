import { SenhaService } from '@adapters/services/senha.service'
import { EntrarController } from '@domains/autenticacao/controllers'
import type { DependenciasDaAutenticacao } from '@domains/autenticacao/interfaces'
import { SessaoRepositoryForaDeTransacao, UsuarioRepository } from '@domains/autenticacao/repository'
import { EntrarInteractor } from '@domains/autenticacao/usecases'
import { Presenter } from '@protocols/presenter'

export function makeEntrarController({ banco, tokens, producao }: DependenciasDaAutenticacao) {
  const senhas = new SenhaService()
  const interactor = new EntrarInteractor({
    usuarios: new UsuarioRepository(banco),
    sessoes: new SessaoRepositoryForaDeTransacao(banco),
    senhas,
    tokens,
    // Calculado uma vez, na montagem das rotas
    hashFalso: senhas.hash('senha-que-nao-existe'),
    presenter: new Presenter(),
  })
  return new EntrarController({ interactor, producao })
}
