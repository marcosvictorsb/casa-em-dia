import { paraDivisao } from '@shared/gasto/divisao'
import { MAXIMO } from '@shared/limites'
import { diaNoMes } from '@shared/mes'
import { nomeDaForma } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'
import type { FormaPagamento, Papel, TipoDivisao } from '../../../gerado/prisma/client'

/** Colunas que a criação e a edição gravam. A chave de importação não é uma delas. */
export interface DadosDoLancamento {
  pagoPorId: number
  descricao: string
  categoria: string
  formaPagamento: FormaPagamento
  valorCentavos: number
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
  data: Date
  mes: string
}

/** O que a resposta usa, gravado ou previsto. */
export interface Lancamento extends DadosDoLancamento {
  /** Texto nos previstos, que não existem no banco. */
  id: number | string
  contaFixaId: number | null
  pagoPor: { papel: Papel }
  previsto?: boolean
}

/** Conta fixa que ainda vai virar lançamento em um mês futuro. */
export interface ContaAPrever extends Omit<DadosDoLancamento, 'data' | 'mes'> {
  id: number
  diaVencimento: number
  pagoPor: { papel: Papel }
}

export class LancamentoEntity {
  static readonly MAXIMO_EM_LOTE = 2000

  /** Id como chegou na URL, ou nulo se não pode existir no banco. */
  static idDe(texto: unknown): number | null {
    const id = Number(texto)
    return Number.isInteger(id) && id > 0 && id <= MAXIMO ? id : null
  }

  /**
   * O id do previsto é um texto (`previsto-` e o id da conta fixa), para não se
   * confundir com o de um lançamento: as rotas de editar e excluir respondem 404.
   */
  static previsto(conta: ContaAPrever, mes: string): Lancamento {
    return {
      id: `previsto-${conta.id}`,
      contaFixaId: conta.id,
      pagoPorId: conta.pagoPorId,
      pagoPor: conta.pagoPor,
      data: diaNoMes(mes, conta.diaVencimento),
      mes,
      descricao: conta.descricao,
      categoria: conta.categoria,
      formaPagamento: conta.formaPagamento,
      valorCentavos: conta.valorCentavos,
      divisao: conta.divisao,
      parteDonoCentavos: conta.parteDonoCentavos,
      parteOutraCentavos: conta.parteOutraCentavos,
      previsto: true,
    }
  }

  static paraResposta(lancamento: Lancamento, usuario: UsuarioLogado) {
    return {
      id: lancamento.id,
      data: lancamento.data.toISOString().slice(0, 10),
      mes: lancamento.mes,
      descricao: lancamento.descricao,
      categoria: lancamento.categoria,
      formaPagamento: nomeDaForma(lancamento.formaPagamento),
      valor: lancamento.valorCentavos,
      pagoPor: pessoaDoPapel(lancamento.pagoPor.papel),
      divisao: paraDivisao(lancamento),
      contaFixa: lancamento.contaFixaId !== null,
      previsto: lancamento.previsto ?? false,
      podeEditar: !lancamento.previsto && lancamento.pagoPorId === usuario.id,
    }
  }
}
