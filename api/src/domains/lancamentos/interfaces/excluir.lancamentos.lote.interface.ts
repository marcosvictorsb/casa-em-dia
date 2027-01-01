import type { ExcluirLancamentosLoteInteractor } from '@domains/lancamentos/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacao } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentoRepository } from './default.interfaces'

export interface InputExcluirLancamentosLote {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  corpo: unknown
}

export type ExcluirLancamentosLoteInteractorDependencies = {
  transacao: ITransacao<{ lancamentos: ILancamentoRepository }>
  presenter: IPresenter
}

export type ExcluirLancamentosLoteControllerDependencies = {
  interactor: Pick<ExcluirLancamentosLoteInteractor, 'execute'>
}
