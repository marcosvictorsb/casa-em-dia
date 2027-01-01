import { createHash } from 'node:crypto'
import {
  chaveDaLoja,
  ErroDaFatura,
  lerFaturaInter,
  type ItemDaFatura,
  type MarcacaoAnterior,
} from '@financeiro/dominio'
import { paraDivisao } from '@shared/gasto/divisao'
import { MAXIMO } from '@shared/limites'
import type { TipoDivisao } from '../../../gerado/prisma/client'

export type ItemLido = Omit<ItemDaFatura, 'chave'>

export interface Fatura {
  /** Quantos itens de valor zero ficaram de fora. */
  ignorados: number
  /** Pela chave que vai para o banco e para a tela. */
  itens: Map<string, ItemLido>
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
