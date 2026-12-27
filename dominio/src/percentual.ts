import { arredondarFracao, CEM_POR_CENTO, exigirNaoNegativo, somar } from './valores'

/**
 * Percentual do dono da casa, em pontos base, a partir dos salários em centavos.
 * A parte da outra pessoa é arredondada e o dono fica com o restante.
 */
export function percentualPorRenda(salarioDono: number, salarioOutra: number): number {
  exigirNaoNegativo(salarioDono)
  exigirNaoNegativo(salarioOutra)
  const total = somar([salarioDono, salarioOutra])
  if (total === 0) throw new Error('Informe ao menos um salário maior que zero')
  return CEM_POR_CENTO - arredondarFracao(salarioOutra, CEM_POR_CENTO, total)
}
