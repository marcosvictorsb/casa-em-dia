import type { IGerarLancamentosDoMes } from '@domains/contas-fixas/interfaces'
import type { IRendaRepository, IReservaRepository } from '@domains/privados/interfaces'
import type { BuscarResumoInteractor } from '@domains/resumo/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { RepositoriosDoAcerto } from './default.interfaces'

export interface InputBuscarResumo {
  usuario: UsuarioLogado
  /** Como chegou na URL: o interactor é quem valida. */
  mes: unknown
}

export type BuscarResumoInteractorDependencies = RepositoriosDoAcerto & {
  rendas: IRendaRepository
  reservas: IReservaRepository
  gerarLancamentos: IGerarLancamentosDoMes
  presenter: IPresenter
  agora: () => Date
}

export type BuscarResumoControllerDependencies = {
  interactor: Pick<BuscarResumoInteractor, 'execute'>
}
