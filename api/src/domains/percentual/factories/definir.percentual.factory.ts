import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import { DefinirPercentualController } from '@domains/percentual/controllers'
import { PercentualRepository } from '@domains/percentual/repository'
import { DefinirPercentualInteractor } from '@domains/percentual/usecases'
import { criarTransacaoDaCasa } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeDefinirPercentualController({ banco, agora }: Dependencias) {
  const geracao = makeGerarLancamentosDoMesInteractor(banco)
  const interactor = new DefinirPercentualInteractor({
    transacao: criarTransacaoDaCasa(banco, (tx) => ({
      percentuais: new PercentualRepository(tx),
    })),
    gerarLancamentos: (casaId, mesAtual) => geracao.execute({ casaId, mesAtual }),
    presenter: new Presenter(),
    agora,
  })
  return new DefinirPercentualController({ interactor })
}
