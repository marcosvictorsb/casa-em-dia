import { LancamentoEntity, ParcelaEntity, type Lancamento } from '@domains/lancamentos/entity'
import type { ILancamentoRepository } from '@domains/lancamentos/interfaces'
import { veGasto } from '@shared/gasto/visibilidade'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Lançamentos do mês que a pessoa pode ver. Em mês futuro, junta as contas fixas
 * que ainda vão virar lançamento e as parcelas que ainda não vieram na fatura,
 * marcadas como previstas. Só consulta: a previsão não grava lançamento, mês
 * gerado nem percentual.
 *
 * `percentualDono` é o do mês consultado. Usado na listagem e no acerto.
 */
export async function lancamentosDoMes(
  lancamentos: ILancamentoRepository,
  usuario: UsuarioLogado,
  mes: string,
  percentualDono: number,
  mesAtual: string,
): Promise<(Lancamento & { previsto: boolean })[]> {
  const gravados = await lancamentos.visiveisDoMes(usuario, mes)
  const reais = gravados.map((lancamento) => ({ ...lancamento, previsto: false }))
  if (mes <= mesAtual) return reais

  const contas = await lancamentos.contasAPrever(usuario, mes, percentualDono)
  const previstos = contas.map((conta) => ({
    ...LancamentoEntity.previsto(conta, mes),
    previsto: true,
  }))

  // Calculadas com todas as da casa, para não duplicar; a visibilidade filtra o
  // resultado, e nada das outras sai daqui
  const parcelados = await lancamentos.parceladosDaCasa(usuario)
  const parcelas = ParcelaEntity.doMes(parcelados, mes)
    .filter((parcela) => veGasto(usuario, parcela, percentualDono))
    .map((parcela) => ({ ...parcela, previsto: true }))

  // A ordenação é estável: no mesmo dia, os gravados vêm antes
  return [...reais, ...previstos, ...parcelas].sort((a, b) => a.data.getTime() - b.data.getTime())
}
