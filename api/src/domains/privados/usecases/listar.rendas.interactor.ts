import type {
  InputListarRendas,
  ListarRendasInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'

export class ListarRendasInteractor {
  constructor(private params: ListarRendasInteractorDependencies) {}

  async execute({ usuario, mes }: InputListarRendas): Promise<HttpResponse> {
    const { rendas, presenter } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)

    return presenter.ok(await rendas.doMes(usuario, lido.data))
  }
}
