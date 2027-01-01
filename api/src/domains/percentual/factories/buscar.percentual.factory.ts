import { BuscarPercentualController } from '@domains/percentual/controllers'
import { PercentualRepository } from '@domains/percentual/repository'
import { BuscarPercentualInteractor } from '@domains/percentual/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeBuscarPercentualController({ banco }: Dependencias) {
  const interactor = new BuscarPercentualInteractor({
    percentuais: new PercentualRepository(banco),
    presenter: new Presenter(),
  })
  return new BuscarPercentualController({ interactor })
}
