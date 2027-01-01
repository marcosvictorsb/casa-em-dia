import type { SalvarRendaInteractor } from '@domains/privados/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { ITransacaoDaCasa } from '@protocols/transacao'
import type { UsuarioLogado } from '@shared/usuario'
import type { IRendaRepository } from './default.interfaces'

export interface InputSalvarRenda {
  usuario: UsuarioLogado
  /** Como chegou no pedido: o interactor é quem valida. */
  mes: unknown
  corpo: unknown
}

export type SalvarRendaInteractorDependencies = {
  transacao: ITransacaoDaCasa<{ rendas: IRendaRepository }>
  presenter: IPresenter
}

export type SalvarRendaControllerDependencies = {
  interactor: Pick<SalvarRendaInteractor, 'execute'>
}
