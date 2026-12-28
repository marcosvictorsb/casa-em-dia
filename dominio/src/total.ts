import { dividir, type Divisao, type Partes } from './divisao'
import { somar } from './valores'

/** Soma, em centavos, dos itens recebidos. Quem chama decide o que entra. */
export function totalDosValores(itens: { valor: number }[]): number {
  return somar(itens.map((item) => item.valor))
}

/** Soma a parte de cada pessoa, dividindo (e arredondando) item a item. */
export function totalDasPartes(
  itens: { valor: number; divisao: Divisao }[],
  percentualDono: number,
): Partes {
  const partes = itens.map((item) => dividir(item.valor, item.divisao, percentualDono))
  return {
    dono: somar(partes.map((parte) => parte.dono)),
    outra: somar(partes.map((parte) => parte.outra)),
  }
}
