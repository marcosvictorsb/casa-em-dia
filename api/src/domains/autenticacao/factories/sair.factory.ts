import { SairController } from '@domains/autenticacao/controllers'
import type { DependenciasDaAutenticacao } from '@domains/autenticacao/interfaces'
import { SessaoRepository } from '@domains/autenticacao/repository'
import { SairInteractor } from '@domains/autenticacao/usecases'
import { Presenter } from '@protocols/presenter'

export function makeSairController({ banco, tokens, producao }: DependenciasDaAutenticacao) {
  const interactor = new SairInteractor({
    sessoes: new SessaoRepository(banco),
    tokens,
    presenter: new Presenter(),
  })
  return new SairController({ interactor, producao })
}
