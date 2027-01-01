import type { ListarLancamentosInteractor } from '@domains/lancamentos/usecases'
import type { IGerarLancamentosDoMes } from '@domains/contas-fixas/interfaces'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentoRepository } from './default.interfaces'

export interface InputListarLancamentos {
  usuario: UsuarioLogado
  /** Como chegou na URL: o interactor é quem valida. */
  mes: unknown
}

export type ListarLancamentosInteractorDependencies = {
  lancamentos: ILancamentoRepository
  percentuais: IPercentualRepository
  gerarLancamentos: IGerarLancamentosDoMes
  presenter: IPresenter
  agora: () => Date
}

export type ListarLancamentosControllerDependencies = {
  interactor: Pick<ListarLancamentosInteractor, 'execute'>
}
