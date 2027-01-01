import { DefinirPercentualController } from '@domains/percentual/controllers'
import { PercentualRepository } from '@domains/percentual/repository'
import { DefinirPercentualInteractor } from '@domains/percentual/usecases'
import { criarTransacaoDaCasa } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'
import { gerarLancamentos } from '../../../geracao'

export function makeDefinirPercentualController({ banco, agora }: Dependencias) {
  const interactor = new DefinirPercentualInteractor({
    transacao: criarTransacaoDaCasa(banco, (tx) => ({
      percentuais: new PercentualRepository(tx),
    })),
    gerarLancamentos: (casaId, mesAtual) => gerarLancamentos(banco, casaId, mesAtual),
    presenter: new Presenter(),
    agora,
  })
  return new DefinirPercentualController({ interactor })
}
