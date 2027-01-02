import type { IContaFixaRepository, IGeracaoRepository } from '@domains/contas-fixas/interfaces'
import type { TornarContaFixaInteractor } from '@domains/lancamentos/usecases'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacao } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentoRepository } from './default.interfaces'

export interface InputTornarContaFixa {
  usuario: UsuarioLogado
  /** Como chegaram no pedido: o interactor é quem valida. */
  id: unknown
  corpo: unknown
}

export type TornarContaFixaInteractorDependencies = {
  transacao: ITransacao<{
    lancamentos: ILancamentoRepository
    contas: IContaFixaRepository
    geracao: IGeracaoRepository
    percentuais: IPercentualRepository
  }>
  presenter: IPresenter
  agora: () => Date
}

export type TornarContaFixaControllerDependencies = {
  interactor: Pick<TornarContaFixaInteractor, 'execute'>
}
