import type { ListarOpcoesInteractorDependencies } from '@domains/leitura/interfaces'
import type { HttpResponse } from '@protocols/http'
import { CATEGORIAS, NOMES_DAS_FORMAS } from '@shared/opcoes'

export class ListarOpcoesInteractor {
  constructor(private params: ListarOpcoesInteractorDependencies) {}

  async execute(): Promise<HttpResponse> {
    return this.params.presenter.ok({
      categorias: CATEGORIAS,
      formasPagamento: NOMES_DAS_FORMAS,
    })
  }
}
