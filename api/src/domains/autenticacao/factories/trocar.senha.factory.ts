import { SenhaService } from '@adapters/services/senha.service'
import { TrocarSenhaController } from '@domains/autenticacao/controllers'
import type { DependenciasDaAutenticacao } from '@domains/autenticacao/interfaces'
import { SessaoRepository, UsuarioRepository } from '@domains/autenticacao/repository'
import { TrocarSenhaInteractor } from '@domains/autenticacao/usecases'
import { criarTransacaoPadrao } from '@infra/database/transacao'
import { Presenter } from '@protocols/presenter'

export function makeTrocarSenhaController({ banco, tokens, producao }: DependenciasDaAutenticacao) {
  const interactor = new TrocarSenhaInteractor({
    usuarios: new UsuarioRepository(banco),
    sessoes: new SessaoRepository(banco),
    transacao: criarTransacaoPadrao(banco, (tx) => ({
      usuarios: new UsuarioRepository(tx),
      sessoes: new SessaoRepository(tx),
    })),
    senhas: new SenhaService(),
    tokens,
    presenter: new Presenter(),
  })
  return new TrocarSenhaController({ interactor, producao })
}
