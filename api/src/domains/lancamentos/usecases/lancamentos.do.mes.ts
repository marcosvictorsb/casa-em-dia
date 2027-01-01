import { LancamentoEntity, type Lancamento } from '@domains/lancamentos/entity'
import type { ILancamentoRepository } from '@domains/lancamentos/interfaces'
import type { UsuarioLogado } from '@shared/usuario'

/**
 * Lançamentos do mês que a pessoa pode ver. Em mês futuro, junta as contas fixas
 * que ainda vão virar lançamento, marcadas como previstas. Só consulta: a
 * previsão não grava lançamento, mês gerado nem percentual.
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

  // A ordenação é estável: no mesmo dia, os gravados vêm antes
  return [...reais, ...previstos].sort((a, b) => a.data.getTime() - b.data.getTime())
}
