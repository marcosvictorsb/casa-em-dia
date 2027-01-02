import { ContaFixaRepository, GeracaoRepository } from '@domains/contas-fixas/repository'
import { TornarContaFixaController } from '@domains/lancamentos/controllers'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { TornarContaFixaInteractor } from '@domains/lancamentos/usecases'
import { PercentualRepository } from '@domains/percentual/repository'
import { criarTransacao } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeTornarContaFixaController({ banco, agora }: Dependencias) {
  const interactor = new TornarContaFixaInteractor({
    transacao: criarTransacao(banco, (tx) => ({
      lancamentos: new LancamentoRepository(tx),
      contas: new ContaFixaRepository(tx),
      geracao: new GeracaoRepository(tx),
      percentuais: new PercentualRepository(tx),
    })),
    presenter: new Presenter(),
    agora,
  })
  return new TornarContaFixaController({ interactor })
}
