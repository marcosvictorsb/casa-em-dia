import { AtualizarReservaController } from '@domains/privados/controllers'
import { ReservaRepository } from '@domains/privados/repository'
import { AtualizarReservaInteractor } from '@domains/privados/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeAtualizarReservaController({ banco }: Dependencias) {
  const interactor = new AtualizarReservaInteractor({
    reservas: new ReservaRepository(banco),
    presenter: new Presenter(),
  })
  return new AtualizarReservaController({ interactor })
}
