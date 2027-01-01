import type { AtualizarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IContaFixaRepository } from './default.interfaces'
import type { IGerarLancamentosDoMes } from './gerar.lancamentos.do.mes.interface'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

export interface InputAtualizarContaFixa {
  usuario: UsuarioLogado
  /** Como chegaram no pedido: o interactor é quem valida. */
  id: unknown
  corpo: unknown
}

export type AtualizarContaFixaInteractorDependencies = {
  contas: IContaFixaRepository
  percentuais: IPercentualRepository
  gerarLancamentos: IGerarLancamentosDoMes
  presenter: IPresenter
  agora: () => Date
}

export type AtualizarContaFixaControllerDependencies = {
  interactor: Pick<AtualizarContaFixaInteractor, 'execute'>
}
