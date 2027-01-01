import type { IPercentualRepository } from '@domains/percentual/interfaces'
import type { DadosDoPagamento, LancamentoDoMes, Pagamento } from '@domains/resumo/entity'
import type { UsuarioLogado } from '@shared/usuario'

export interface IPagamentoRepository {
  doMes(usuario: UsuarioLogado, mes: string): Promise<Pagamento[]>
  /** Grava o que o usuário recebeu da outra pessoa da casa e devolve o id. */
  registrarRecebido(usuario: UsuarioLogado, dados: DadosDoPagamento): Promise<number>
  /** Nulo se o pagamento não existe na casa. */
  buscarDaCasa(usuario: UsuarioLogado, id: number): Promise<{ deId: number } | null>
  /** Falso se não existe na casa ou se foi o próprio usuário que passou o dinheiro. */
  excluirRecebido(usuario: UsuarioLogado, id: number): Promise<boolean>
}

/** Lançamentos do mês que a pessoa pode ver; mês futuro junta os previstos. Não grava. */
export interface ILancamentosDoMes {
  doMes(
    usuario: UsuarioLogado,
    mes: string,
    percentualDono: number,
    mesAtual: string,
  ): Promise<LancamentoDoMes[]>
}

/** O que o cálculo do acerto consulta. */
export interface RepositoriosDoAcerto {
  percentuais: IPercentualRepository
  lancamentos: ILancamentosDoMes
  pagamentos: IPagamentoRepository
}
