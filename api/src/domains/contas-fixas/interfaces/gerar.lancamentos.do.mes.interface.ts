import type { GerarLancamentosDoMesInteractor } from '@domains/contas-fixas/usecases'
import type { IPercentualRepositoryForaDeTransacao } from '@domains/percentual/interfaces'
import type { ITransacao } from '@protocols/transacao'
import type { IGeracaoRepository } from './default.interfaces'

export interface InputGerarLancamentosDoMes {
  /** Sempre a do usuário do token. */
  casaId: number
  mesAtual: string
  /** Gera só esta conta. */
  contaId?: number
}

export type GerarLancamentosDoMesInteractorDependencies = {
  contas: IGeracaoRepository
  percentuais: IPercentualRepositoryForaDeTransacao
  transacao: ITransacao<{ contas: IGeracaoRepository }>
}

/** Como os outros casos de uso enxergam a geração. */
export type IGerarLancamentosDoMes = Pick<GerarLancamentosDoMesInteractor, 'execute'>
