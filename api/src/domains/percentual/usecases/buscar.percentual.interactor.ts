import { PercentualEntity } from '@domains/percentual/entity'
import type {
  BuscarPercentualInteractorDependencies,
  InputBuscarPercentual,
} from '@domains/percentual/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'

export class BuscarPercentualInteractor {
  constructor(private params: BuscarPercentualInteractorDependencies) {}

  async execute({ usuario, mes }: InputBuscarPercentual): Promise<HttpResponse> {
    const { percentuais, presenter } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)

    const percentualDono = await percentuais.doMes(usuario, lido.data)
    return presenter.ok({
      mes: lido.data,
      percentualDono,
      podeEditar: PercentualEntity.podeSerMudadoPor(usuario),
    })
  }
}
