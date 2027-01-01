import { CriarReservaController } from '@domains/privados/controllers'
import { ReservaRepository } from '@domains/privados/repository'
import { CriarReservaInteractor } from '@domains/privados/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeCriarReservaController({ banco }: Dependencias) {
  const interactor = new CriarReservaInteractor({
    reservas: new ReservaRepository(banco),
    presenter: new Presenter(),
  })
  return new CriarReservaController({ interactor })
}
