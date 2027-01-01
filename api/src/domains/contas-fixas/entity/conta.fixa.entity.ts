import { dividir } from '@financeiro/dominio'
import { paraDivisao } from '@shared/gasto/divisao'
import { MAXIMO } from '@shared/limites'
import { mesesEntre, somarMeses } from '@shared/mes'
import { nomeDaForma } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'
import type { FormaPagamento, Papel, TipoDivisao } from '../../../gerado/prisma/client'

/** Colunas que o cadastro grava. */
export interface DadosDaContaFixa {
  pagoPorId: number
  descricao: string
  categoria: string
  formaPagamento: FormaPagamento
  valorCentavos: number
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
  diaVencimento: number
  mesInicio: string
}

export interface ContaFixa extends DadosDaContaFixa {
  id: number
  ativa: boolean
}

export interface ContaFixaComPagador extends ContaFixa {
  pagoPor: { papel: Papel }
}

/** Com os meses já resolvidos: gerados ou pulados. */
export interface ContaFixaComMeses extends ContaFixa {
  meses: { mes: string }[]
}

export class ContaFixaEntity {
  /** Quanto o início pode ficar no passado: um ano digitado errado criaria centenas de gastos. */
  static readonly MESES_PARA_TRAS = 24

  static inicioMaisAntigo(mesAtual: string) {
    return somarMeses(mesAtual, -ContaFixaEntity.MESES_PARA_TRAS)
  }

  /** Id como chegou na URL, ou nulo se não pode existir no banco. */
  static idDe(texto: unknown): number | null {
    const id = Number(texto)
    return Number.isInteger(id) && id > 0 && id <= MAXIMO ? id : null
  }

  /** Meses do início até `ate` que ainda não têm lançamento nem foram pulados. */
  static mesesPendentes(conta: ContaFixaComMeses, ate: string) {
    const resolvidos = new Set(conta.meses.map(({ mes }) => mes))
    return mesesEntre(conta.mesInicio, ate).filter((mes) => !resolvidos.has(mes))
  }

  static paraResposta(conta: ContaFixaComPagador, usuario: UsuarioLogado, percentualDono: number) {
    const divisao = paraDivisao(conta)
    return {
      id: conta.id,
      descricao: conta.descricao,
      categoria: conta.categoria,
      formaPagamento: nomeDaForma(conta.formaPagamento),
      valor: conta.valorCentavos,
      pagoPor: pessoaDoPapel(conta.pagoPor.papel),
      divisao,
      diaVencimento: conta.diaVencimento,
      mesInicio: conta.mesInicio,
      ativa: conta.ativa,
      podeEditar: conta.pagoPorId === usuario.id,
      minhaParte: dividir(conta.valorCentavos, divisao, percentualDono)[
        pessoaDoPapel(usuario.papel)
      ],
    }
  }
}
