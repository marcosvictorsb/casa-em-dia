import type { AtivarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { ITransacao } from '@protocols/transacao'
import type { IContaFixaRepository, IGeracaoRepository } from './default.interfaces'
import type { IGerarLancamentosDoMes } from './gerar.lancamentos.do.mes.interface'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'

export interface InputAtivarContaFixa {
  usuario: UsuarioLogado
  /** Como chegaram no pedido: o interactor é quem valida. */
  id: unknown
  corpo: unknown
}

export type AtivarContaFixaInteractorDependencies = {
  contas: IContaFixaRepository
  percentuais: IPercentualRepository
  gerarLancamentos: IGerarLancamentosDoMes
  transacao: ITransacao<{ geracao: IGeracaoRepository }>
  presenter: IPresenter
  agora: () => Date
}

export type AtivarContaFixaControllerDependencies = {
  interactor: Pick<AtivarContaFixaInteractor, 'execute'>
}
