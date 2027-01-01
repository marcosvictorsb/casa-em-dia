import { SenhaService } from '@adapters/services/senha.service'
import { UsuarioRepository } from '@domains/autenticacao/repository'
import { CriarCasaComUsuariosInteractor } from '@domains/autenticacao/usecases'
import type { Banco } from '@infra/database/banco'

/** Cria a casa e os dois usuários a partir das variáveis do .env. */
export function criarCasaComUsuarios(banco: Banco, ambiente: NodeJS.ProcessEnv) {
  const interactor = new CriarCasaComUsuariosInteractor({
    usuarios: new UsuarioRepository(banco),
    senhas: new SenhaService(),
  })
  return interactor.execute(ambiente)
}
