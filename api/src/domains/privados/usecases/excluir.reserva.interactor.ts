import { ReservaEntity } from '@domains/privados/entity'
import type {
  InputExcluirReserva,
  ExcluirReservaInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'

export class ExcluirReservaInteractor {
  constructor(private params: ExcluirReservaInteractorDependencies) {}

  async execute({ usuario, id }: InputExcluirReserva): Promise<HttpResponse> {
    const { reservas, presenter } = this.params
    const lido = ReservaEntity.idDe(id)
    if (lido === null || !(await reservas.excluir(usuario, lido))) {
      return presenter.notFound('Reserva não encontrada')
    }
    return presenter.noContent()
  }
}
