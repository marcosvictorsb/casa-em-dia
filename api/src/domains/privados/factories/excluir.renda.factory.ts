import { ExcluirRendaController } from '@domains/privados/controllers'
import { RendaRepository } from '@domains/privados/repository'
import { ExcluirRendaInteractor } from '@domains/privados/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeExcluirRendaController({ banco }: Dependencias) {
  const interactor = new ExcluirRendaInteractor({
    rendas: new RendaRepository(banco),
    presenter: new Presenter(),
  })
  return new ExcluirRendaController({ interactor })
}
