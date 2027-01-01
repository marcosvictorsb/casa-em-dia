import { ImportarFaturaController } from '@domains/importacao/controllers'
import { ImportacaoRepository } from '@domains/importacao/repository'
import { ImportarFaturaInteractor } from '@domains/importacao/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import { criarTransacaoDaCasa } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeImportarFaturaController({ banco }: Dependencias) {
  const interactor = new ImportarFaturaInteractor({
    percentuais: new PercentualRepository(banco),
    transacao: criarTransacaoDaCasa(banco, (tx) => ({
      importacoes: new ImportacaoRepository(tx),
      percentuais: new PercentualRepository(tx),
    })),
    presenter: new Presenter(),
  })
  return new ImportarFaturaController({ interactor })
}
