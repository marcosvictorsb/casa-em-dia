import { dividir, type Divisao, type Pessoa } from '@financeiro/dominio'
import { paraDivisao } from '@shared/gasto/divisao'
import { pessoaDoPapel } from '@shared/pessoa'
import type { Papel, TipoDivisao } from '../../../gerado/prisma/client'

/** O que o resumo usa de um lançamento do mês, gravado ou previsto. */
export interface LancamentoDoMes {
  /** Texto quando é uma conta fixa ainda prevista. */
  id: number | string
  data: Date
  descricao: string
  categoria: string
  contaFixaId: number | null
  valorCentavos: number
  pagoPor: { papel: Papel }
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
  previsto: boolean
}

export class GastoDoMesEntity {
  static doLancamento(lancamento: LancamentoDoMes) {
    return {
      id: lancamento.id,
      data: lancamento.data.toISOString().slice(0, 10),
      descricao: lancamento.descricao,
      categoria: lancamento.categoria,
      contaFixa: lancamento.contaFixaId !== null,
      valor: lancamento.valorCentavos,
      pagoPor: pessoaDoPapel(lancamento.pagoPor.papel),
      divisao: paraDivisao(lancamento) as Divisao,
      previsto: lancamento.previsto,
    }
  }

  /** Só entra no acerto o gasto em que quem não pagou tem parte. */
  static entraNoAcerto(
    gasto: { valor: number; divisao: Divisao; pagoPor: Pessoa },
    percentualDono: number,
  ) {
    const naoPagou: Pessoa = gasto.pagoPor === 'dono' ? 'outra' : 'dono'
    return dividir(gasto.valor, gasto.divisao, percentualDono)[naoPagou] !== 0
  }
}
