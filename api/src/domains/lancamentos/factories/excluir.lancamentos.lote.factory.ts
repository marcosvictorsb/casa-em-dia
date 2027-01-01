import { ExcluirLancamentosLoteController } from '@domains/lancamentos/controllers'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import { ExcluirLancamentosLoteInteractor } from '@domains/lancamentos/usecases'
import { criarTransacao } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeExcluirLancamentosLoteController({ banco }: Dependencias) {
  const interactor = new ExcluirLancamentosLoteInteractor({
    transacao: criarTransacao(banco, (tx) => ({ lancamentos: new LancamentoRepository(tx) })),
    presenter: new Presenter(),
  })
  return new ExcluirLancamentosLoteController({ interactor })
}
