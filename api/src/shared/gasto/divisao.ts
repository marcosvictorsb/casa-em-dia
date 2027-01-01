// Conversão da divisão entre o formato da API e as colunas do banco.
import type { Divisao } from '@financeiro/dominio'
import type { TipoDivisao } from '../../gerado/prisma/client'

const TIPOS = {
  proporcional: 'PROPORCIONAL',
  meio: 'MEIO',
  soDono: 'SO_DONO',
  soOutra: 'SO_OUTRA',
  personalizado: 'PERSONALIZADO',
} as const

export function colunasDaDivisao(divisao: Divisao) {
  return {
    divisao: TIPOS[divisao.tipo],
    parteDonoCentavos: divisao.tipo === 'personalizado' ? divisao.parteDono : null,
    parteOutraCentavos: divisao.tipo === 'personalizado' ? divisao.parteOutra : null,
  }
}

export function paraDivisao(gasto: {
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
}): Divisao {
  switch (gasto.divisao) {
    case 'PROPORCIONAL':
      return { tipo: 'proporcional' }
    case 'MEIO':
      return { tipo: 'meio' }
    case 'SO_DONO':
      return { tipo: 'soDono' }
    case 'SO_OUTRA':
      return { tipo: 'soOutra' }
    case 'PERSONALIZADO':
      // O banco exige as duas partes neste tipo
      return {
        tipo: 'personalizado',
        parteDono: gasto.parteDonoCentavos!,
        parteOutra: gasto.parteOutraCentavos!,
      }
  }
}
