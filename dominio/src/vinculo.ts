import { chaveDaLoja } from './descricao'
import type { Parcela } from './fatura'

/** Item da fatura que pode ser a cobrança de uma conta fixa. */
export interface ItemVinculavel {
  descricao: string
  /** Em centavos inteiros */
  valor: number
  parcela: Parcela | null
}

/** Conta fixa do mês que ainda não apareceu em nenhuma fatura. */
export interface ContaVinculavel {
  id: number
  descricao: string
  /** Nome que veio na fatura da última vez que foi vinculada */
  descricaoNaFatura: string | null
  valor: number
}

/** Cobrança de conta fixa não é parcela nem estorno. */
export const podeSerContaFixa = (item: ItemVinculavel) => item.parcela === null && item.valor > 0

/** As palavras de um nome aparecem, juntas e inteiras, dentro do outro */
function nomeParecido(a: string, b: string): boolean {
  const palavras = (texto: string) => ` ${chaveDaLoja(texto).replace(/[^A-Z0-9]+/g, ' ').trim()} `
  const [curto, longo] = [palavras(a), palavras(b)].sort((x, y) => x.length - y.length) as [
    string,
    string,
  ]
  // Menos de três letras casaria com quase tudo
  return curto.trim().length >= 3 && longo.includes(curto)
}

/** Do mais forte ao mais fraco */
const CRITERIOS: ((item: ItemVinculavel, conta: ContaVinculavel) => boolean)[] = [
  (item, conta) =>
    conta.descricaoNaFatura !== null &&
    chaveDaLoja(conta.descricaoNaFatura) === chaveDaLoja(item.descricao),
  (item, conta) => nomeParecido(item.descricao, conta.descricao),
  (item, conta) => item.valor === conta.valor,
]

/**
 * Para cada item, o id da conta fixa sugerida, ou nulo. Cada conta é sugerida a um
 * item só, e apenas quando não há dúvida: um item para uma conta no critério.
 */
export function sugerirContasFixas(
  itens: readonly ItemVinculavel[],
  contas: readonly ContaVinculavel[],
): (number | null)[] {
  const sugestoes: (number | null)[] = itens.map(() => null)
  const usadas = new Set<number>()

  for (const combina of CRITERIOS) {
    const pares = itens.flatMap((item, posicao) =>
      sugestoes[posicao] !== null || !podeSerContaFixa(item)
        ? []
        : contas
            .filter((conta) => !usadas.has(conta.id) && combina(item, conta))
            .map((conta) => ({ posicao, id: conta.id })),
    )
    for (const { posicao, id } of pares) {
      const unico = pares.filter((p) => p.posicao === posicao || p.id === id).length === 1
      if (!unico) continue
      sugestoes[posicao] = id
      usadas.add(id)
    }
  }
  return sugestoes
}
