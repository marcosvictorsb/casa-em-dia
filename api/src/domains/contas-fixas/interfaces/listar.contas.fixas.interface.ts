import type { ListarContasFixasInteractor } from '@domains/contas-fixas/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IContaFixaRepository } from './default.interfaces'
import type { IGerarLancamentosDoMes } from './gerar.lancamentos.do.mes.interface'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

export interface InputListarContasFixas {
  usuario: UsuarioLogado
}

export type ListarContasFixasInteractorDependencies = {
  contas: IContaFixaRepository
  percentuais: IPercentualRepository
  gerarLancamentos: IGerarLancamentosDoMes
  presenter: IPresenter
  agora: () => Date
}

export type ListarContasFixasControllerDependencies = {
  interactor: Pick<ListarContasFixasInteractor, 'execute'>
}
