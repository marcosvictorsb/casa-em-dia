import type { BuscarAcompanhamentoInteractor } from '@domains/acompanhamento/usecases'
import type { IGerarLancamentosDoMes } from '@domains/contas-fixas/interfaces'
import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { IRendaRepository, IReservaRepository } from '@domains/privados/interfaces'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { ILancamentosDoAcompanhamento } from './default.interfaces'

export interface InputBuscarAcompanhamento {
  usuario: UsuarioLogado
  /** Como chegou na URL: o interactor é quem valida. */
  mes: unknown
}

export type BuscarAcompanhamentoInteractorDependencies = {
  percentuais: IPercentualRepository
  lancamentos: ILancamentosDoAcompanhamento
  rendas: IRendaRepository
  reservas: IReservaRepository
  gerarLancamentos: IGerarLancamentosDoMes
  presenter: IPresenter
  agora: () => Date
}

export type BuscarAcompanhamentoControllerDependencies = {
  interactor: Pick<BuscarAcompanhamentoInteractor, 'execute'>
}
