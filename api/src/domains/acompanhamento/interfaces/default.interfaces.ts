import type { LancamentoLido } from '@domains/acompanhamento/entity'
import type { UsuarioLogado } from '@shared/usuario'

/** Lançamentos do mês que a pessoa pode ver; mês futuro junta os previstos. Não grava. */
export interface ILancamentosDoAcompanhamento {
  doMes(
    usuario: UsuarioLogado,
    mes: string,
    percentualDono: number,
    mesAtual: string,
  ): Promise<LancamentoLido[]>
}
