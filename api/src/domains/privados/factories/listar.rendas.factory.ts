import { ListarRendasController } from '@domains/privados/controllers'
import { RendaRepository } from '@domains/privados/repository'
import { ListarRendasInteractor } from '@domains/privados/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeListarRendasController({ banco }: Dependencias) {
  const interactor = new ListarRendasInteractor({
    rendas: new RendaRepository(banco),
    presenter: new Presenter(),
  })
  return new ListarRendasController({ interactor })
}
