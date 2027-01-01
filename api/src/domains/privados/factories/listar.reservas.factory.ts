import { ListarReservasController } from '@domains/privados/controllers'
import { ReservaRepository } from '@domains/privados/repository'
import { ListarReservasInteractor } from '@domains/privados/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeListarReservasController({ banco }: Dependencias) {
  const interactor = new ListarReservasInteractor({
    reservas: new ReservaRepository(banco),
    presenter: new Presenter(),
  })
  return new ListarReservasController({ interactor })
}
