import type { DefinirPercentualInteractor } from '@domains/percentual/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacaoDaCasa } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { IPercentualRepository } from './default.interfaces'

export interface InputDefinirPercentual {
  usuario: UsuarioLogado
  /** Como chegaram no pedido: o interactor é quem valida. */
  mes: unknown
  corpo: unknown
}

export type DefinirPercentualInteractorDependencies = {
  transacao: ITransacaoDaCasa<{ percentuais: IPercentualRepository }>
  /** Cria os lançamentos das contas fixas já vencidas da casa. */
  gerarLancamentos: (casaId: number, mesAtual: string) => Promise<void>
  presenter: IPresenter
  agora: () => Date
}

export type DefinirPercentualControllerDependencies = {
  interactor: Pick<DefinirPercentualInteractor, 'execute'>
}
