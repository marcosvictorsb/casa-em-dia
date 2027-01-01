import { ExcluirReservaController } from '@domains/privados/controllers'
import { ReservaRepository } from '@domains/privados/repository'
import { ExcluirReservaInteractor } from '@domains/privados/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeExcluirReservaController({ banco }: Dependencias) {
  const interactor = new ExcluirReservaInteractor({
    reservas: new ReservaRepository(banco),
    presenter: new Presenter(),
  })
  return new ExcluirReservaController({ interactor })
}
