import { usuarioPublico } from '@domains/autenticacao/entity'
import type {
  BuscarUsuarioLogadoInteractorDependencies,
  InputBuscarUsuarioLogado,
} from '@domains/autenticacao/interfaces'
import type { HttpResponse } from '@protocols/http'

export class BuscarUsuarioLogadoInteractor {
  constructor(private params: BuscarUsuarioLogadoInteractorDependencies) {}

  async execute({ usuario }: InputBuscarUsuarioLogado): Promise<HttpResponse> {
    return this.params.presenter.ok(usuarioPublico(usuario))
  }
}
