import type {
  InputListarReservas,
  ListarReservasInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'

export class ListarReservasInteractor {
  constructor(private params: ListarReservasInteractorDependencies) {}

  async execute({ usuario, mes }: InputListarReservas): Promise<HttpResponse> {
    const { reservas, presenter } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)

    return presenter.ok(await reservas.doMes(usuario, lido.data))
  }
}
