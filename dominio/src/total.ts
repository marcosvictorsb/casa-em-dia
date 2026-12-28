import { dividir, type Divisao, type Partes, type Pessoa } from './divisao'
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

/**
 * Parte da pessoa em cada categoria, da maior para a menor. Categoria em que
 * ela não tem parte fica de fora.
 */
export function partesPorCategoria(
  itens: { categoria: string; valor: number; divisao: Divisao }[],
  pessoa: Pessoa,
  percentualDono: number,
): { categoria: string; total: number }[] {
  const porCategoria = new Map<string, number[]>()
  for (const { categoria, valor, divisao } of itens) {
    const partes = porCategoria.get(categoria) ?? []
    partes.push(dividir(valor, divisao, percentualDono)[pessoa])
    porCategoria.set(categoria, partes)
  }
  return [...porCategoria]
    .map(([categoria, partes]) => ({ categoria, total: somar(partes) }))
    .filter(({ total }) => total !== 0)
    .sort((a, b) => b.total - a.total || a.categoria.localeCompare(b.categoria, 'pt-BR'))
}
