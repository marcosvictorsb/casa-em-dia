import type { Gasto } from './acerto'
import { dividir, type Pessoa } from './divisao'
import { exigirCentavos, exigirNaoNegativo, exigirPercentual, exigirPessoa, somar } from './valores'

export interface DadosDaSobra {
  pessoa: Pessoa
  salario: number
  gastos: Gasto[]
  percentualDono: number
  /** Reservas e valores separados que não estão entre os gastos. */
  reservas: number[]
}

/**
 * Salário menos a parte da pessoa em cada gasto e menos as reservas.
 * Não importa quem pagou: pressupõe que o acerto do mês será pago.
 */
export function calcularSobra(dados: DadosDaSobra): number {
  const { pessoa, salario, gastos, percentualDono, reservas } = dados
  exigirPessoa(pessoa)
  exigirNaoNegativo(salario)
  exigirPercentual(percentualDono)
  reservas.forEach(exigirNaoNegativo)

  const minhasPartes = gastos.map(
    (gasto) => dividir(gasto.valor, gasto.divisao, percentualDono)[pessoa],
  )
  const sobra = salario - somar(minhasPartes) - somar(reservas)
  exigirCentavos(sobra)
  return sobra
}
