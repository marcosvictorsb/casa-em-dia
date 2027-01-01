import { PrevisualizarFaturaController } from '@domains/importacao/controllers'
import { ImportacaoRepository } from '@domains/importacao/repository'
import { PrevisualizarFaturaInteractor } from '@domains/importacao/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makePrevisualizarFaturaController({ banco }: Dependencias) {
  const interactor = new PrevisualizarFaturaInteractor({
    importacoes: new ImportacaoRepository(banco),
    percentuais: new PercentualRepository(banco),
    presenter: new Presenter(),
  })
  return new PrevisualizarFaturaController({ interactor })
}
