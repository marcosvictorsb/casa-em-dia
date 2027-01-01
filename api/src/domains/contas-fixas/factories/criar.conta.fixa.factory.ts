import { CriarContaFixaController } from '@domains/contas-fixas/controllers'
import { ContaFixaRepository } from '@domains/contas-fixas/repository'
import { CriarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeCriarContaFixaController({ banco, agora }: Dependencias) {
  const interactor = new CriarContaFixaInteractor({
    contas: new ContaFixaRepository(banco),
    percentuais: new PercentualRepository(banco),
    presenter: new Presenter(),
    agora,
  })
  return new CriarContaFixaController({ interactor })
}
