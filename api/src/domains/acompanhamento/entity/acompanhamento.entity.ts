import { partesPorCategoria, totalDasPartes, type Pessoa } from '@financeiro/dominio'
import type { Lancamento } from '@domains/lancamentos/entity'
import { paraDivisao } from '@shared/gasto/divisao'

/** Gravado, ou previsto em mês futuro. */
export type LancamentoLido = Lancamento & { previsto: boolean }

/** Os lançamentos de um mês que a pessoa pode ver, com o percentual desse mês. */
export interface MesDoAcompanhamento {
  lancamentos: LancamentoLido[]
  percentualDono: number
}

export class AcompanhamentoEntity {
  /** Quantos meses cada série mostra. */
  static readonly MESES = 6

  /**
   * Minha parte por origem. Conta fixa conta como conta fixa mesmo paga no
   * cartão; do que resta, o cartão; o resto são os outros.
   */
  static origem({ lancamentos, percentualDono }: MesDoAcompanhamento, pessoa: Pessoa) {
    const total = (itens: Lancamento[]) => minhaParte(itens, percentualDono, pessoa)
    const avulsos = lancamentos.filter((item) => item.contaFixaId === null)
    return {
      contasFixas: total(lancamentos.filter((item) => item.contaFixaId !== null)),
      cartao: total(avulsos.filter((item) => item.formaPagamento === 'CARTAO')),
      outros: total(avulsos.filter((item) => item.formaPagamento !== 'CARTAO')),
    }
  }

  /** Minha parte nos itens que são parcela, reais e previstas. */
  static totalDasParcelas({ lancamentos, percentualDono }: MesDoAcompanhamento, pessoa: Pessoa) {
    const parcelas = lancamentos.filter((item) => item.parcelaNumero !== null)
    return minhaParte(parcelas, percentualDono, pessoa)
  }

  /** Minha parte por categoria nos dois meses, da maior no atual para a menor. */
  static categorias(atual: MesDoAcompanhamento, anterior: MesDoAcompanhamento, pessoa: Pessoa) {
    const porCategoria = ({ lancamentos, percentualDono }: MesDoAcompanhamento) =>
      new Map(
        partesPorCategoria(lancamentos.map(paraGasto), pessoa, percentualDono).map(
          ({ categoria, total }) => [categoria, total],
        ),
      )
    const [noAtual, noAnterior] = [porCategoria(atual), porCategoria(anterior)]
    return [...new Set([...noAtual.keys(), ...noAnterior.keys()])]
      .map((categoria) => ({
        categoria,
        atual: noAtual.get(categoria) ?? 0,
        anterior: noAnterior.get(categoria) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.atual - a.atual ||
          b.anterior - a.anterior ||
          a.categoria.localeCompare(b.categoria, 'pt-BR'),
      )
  }
}

const paraGasto = (item: Lancamento) => ({
  categoria: item.categoria,
  valor: item.valorCentavos,
  divisao: paraDivisao(item),
})

const minhaParte = (itens: Lancamento[], percentualDono: number, pessoa: Pessoa) =>
  totalDasPartes(itens.map(paraGasto), percentualDono)[pessoa]
