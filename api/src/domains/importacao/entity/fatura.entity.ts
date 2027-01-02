import { createHash } from 'node:crypto'
import {
  ajustarDivisao,
  chaveDaLoja,
  conciliarParcelas,
  ErroDaFatura,
  lerFaturaInter,
  sugerirContasFixas,
  type ContaVinculavel,
  type Divisao,
  type ItemDaFatura,
  type MarcacaoAnterior,
  type ParcelaPrevista,
} from '@financeiro/dominio'
import { paraDivisao } from '@shared/gasto/divisao'
import { MAXIMO } from '@shared/limites'
import type { TipoDivisao } from '../../../gerado/prisma/client'

export type ItemLido = Omit<ItemDaFatura, 'chave'>
/** O que vai para o banco: a categoria pode ser a da parcela prevista. */
export type ItemAGravar = Omit<ItemLido, 'categoria'> & { categoria: string }

export interface Fatura {
  /** Quantos itens de valor zero ficaram de fora. */
  ignorados: number
  /** Pela chave que vai para o banco e para a tela. */
  itens: Map<string, ItemLido>
}

/** O que a previsão diz sobre um item da fatura. */
export type Conferencia =
  | { parcelaPrevista: 'confirmada'; divisao: Divisao; categoria: string }
  | { parcelaPrevista: 'emDuvida' }

/** Conta fixa de quem importa que a fatura do mês ainda pode pagar. */
export interface ContaDoMes extends ContaVinculavel {
  /** Nulo quando o mês da conta ainda não foi gerado. */
  lancamentoId: number | null
  categoria: string
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
}

/** O que a sugestão de divisão precisa de um lançamento já gravado. */
export interface LancamentoDoHistorico {
  data: Date
  descricao: string
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
}

export class FaturaEntity {
  /**
   * Itens do arquivo, ou o motivo da recusa (sempre no campo `texto`). Itens de
   * valor zero ficam de fora, porque não existe lançamento sem valor.
   */
  static ler(texto: string): { fatura: Fatura } | { erro: string } {
    let lidos
    try {
      lidos = lerFaturaInter(texto)
    } catch (erro) {
      if (!(erro instanceof ErroDaFatura)) throw erro
      return { erro: erro.message }
    }
    if (lidos.some((item) => Math.abs(item.valor) > MAXIMO)) {
      return { erro: 'A fatura tem um valor alto demais' }
    }
    const comValor = lidos.filter((item) => item.valor !== 0)
    return {
      fatura: {
        ignorados: lidos.length - comValor.length,
        itens: new Map(
          comValor.map(({ chave, descricao, ...item }) => [
            createHash('sha256').update(chave).digest('hex'),
            // O limite da coluna conta caracteres, não unidades UTF-16
            { ...item, descricao: [...descricao].slice(0, 200).join('') },
          ]),
        ),
      },
    }
  }

  /**
   * Quais itens confirmam ou talvez confirmem uma parcela prevista, pela chave.
   * Passe só as previsões de quem importa e as chaves que ela já importou.
   */
  static conferirParcelas(
    { itens }: Fatura,
    importadas: Set<string>,
    previstas: ParcelaPrevista[],
  ) {
    const novos = [...itens]
      .filter(([chave]) => !importadas.has(chave))
      .map(([chave, item]) => ({ ...item, chave }))
    const conferencias = new Map<string, Conferencia>()
    for (const resultado of conciliarParcelas(novos, previstas)) {
      const { chave, valor } = resultado.item
      if (resultado.situacao === 'ambigua') {
        conferencias.set(chave, { parcelaPrevista: 'emDuvida' })
      } else if (resultado.situacao === 'confirma') {
        const { divisao, categoria } = resultado.prevista
        conferencias.set(chave, {
          parcelaPrevista: 'confirmada',
          divisao: ajustarDivisao(divisao, valor),
          categoria: categoria!,
        })
      }
    }
    return conferencias
  }

  /** A conta fixa sugerida para cada item ainda não importado, pela chave. */
  static sugerirContas({ itens }: Fatura, importadas: Set<string>, contas: ContaDoMes[]) {
    const novos = [...itens].filter(([chave]) => !importadas.has(chave))
    const sugestoes = sugerirContasFixas(
      novos.map(([, item]) => item),
      contas,
    )
    return new Map(novos.map(([chave], posicao) => [chave, sugestoes[posicao]!]))
  }

  /** Como cada loja já foi marcada. */
  static historicoPorLoja(lancamentos: LancamentoDoHistorico[]) {
    const porLoja = new Map<string, MarcacaoAnterior[]>()
    for (const lancamento of lancamentos) {
      const loja = chaveDaLoja(lancamento.descricao)
      const marcacoes = porLoja.get(loja) ?? []
      marcacoes.push({
        data: lancamento.data.toISOString().slice(0, 10),
        descricao: lancamento.descricao,
        divisao: paraDivisao(lancamento),
      })
      porLoja.set(loja, marcacoes)
    }
    return porLoja
  }
}
