import type { ISenhaService } from '@adapters/services/senha.service'
import type { IUsuarioRepository } from './default.interfaces'

export type CriarCasaComUsuariosInteractorDependencies = {
  usuarios: IUsuarioRepository
  senhas: ISenhaService
}
