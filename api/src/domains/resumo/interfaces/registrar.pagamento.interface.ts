import type { IGerarLancamentosDoMes } from '@domains/contas-fixas/interfaces'
import type { RegistrarPagamentoInteractor } from '@domains/resumo/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacaoDaCasa } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { RepositoriosDoAcerto } from './default.interfaces'

export interface InputRegistrarPagamento {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type RegistrarPagamentoInteractorDependencies = {
  transacao: ITransacaoDaCasa<RepositoriosDoAcerto>
  gerarLancamentos: IGerarLancamentosDoMes
  presenter: IPresenter
  agora: () => Date
}

export type RegistrarPagamentoControllerDependencies = {
  interactor: Pick<RegistrarPagamentoInteractor, 'execute'>
}
