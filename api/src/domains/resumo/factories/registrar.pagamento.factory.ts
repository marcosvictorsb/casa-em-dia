import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import { RegistrarPagamentoController } from '@domains/resumo/controllers'
import { RegistrarPagamentoInteractor } from '@domains/resumo/usecases'
import { criarTransacaoDaCasa } from '@infra/database/transacao'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'
import { ligarRepositoriosDoAcerto } from './repositorios.do.acerto'

export function makeRegistrarPagamentoController({ banco, agora }: Dependencias) {
  const interactor = new RegistrarPagamentoInteractor({
    transacao: criarTransacaoDaCasa(banco, ligarRepositoriosDoAcerto),
    gerarLancamentos: makeGerarLancamentosDoMesInteractor(banco),
    presenter: new Presenter(),
    agora,
  })
  return new RegistrarPagamentoController({ interactor })
}
