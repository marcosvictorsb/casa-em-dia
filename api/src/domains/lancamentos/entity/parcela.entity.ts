import { planejarProjecoes, type ParcelaPrevista } from '@financeiro/dominio'
import { paraDivisao } from '@shared/gasto/divisao'
import type { Lancamento } from './lancamento.entity'

/** Lançamento gravado que é uma parcela. */
export type LancamentoParcelado = Lancamento & { id: number; importadoPorId?: number | null }

export class ParcelaEntity {
  /**
   * Parcelas que ainda não vieram em nenhuma fatura, de todos os meses, cada uma
   * com o id do lançamento de origem. Calculadas na hora, sem gravar. Passe todas
   * as parcelas gravadas, senão a previsão duplica o que já existe. Cada pagador
   * é uma fatura à parte. As ambíguas não aparecem.
   */
  static prever(gravados: LancamentoParcelado[]): ParcelaPrevista[] {
    // Só se relacionam parcelas da mesma data, total e sinal: separar evita
    // comparar cada lançamento com todos os outros
    const compras = new Map<string, ParcelaPrevista[]>()
    for (const gravado of gravados) {
      const { parcelaNumero: numero, parcelaTotal: total } = gravado
      if (numero === null || total === null) continue
      const data = gravado.data.toISOString().slice(0, 10)
      // A fatura é de quem importou, mesmo que o pagador seja trocado depois
      const fatura = gravado.importadoPorId ?? gravado.pagoPorId
      const chave = [fatura, data, total, Math.sign(gravado.valorCentavos)].join('|')
      const compra = compras.get(chave) ?? []
      compra.push({
        origem: gravado.id,
        mes: gravado.mes,
        data,
        descricao: gravado.descricao,
        categoria: gravado.categoria,
        valor: gravado.valorCentavos,
        parcela: { numero, total },
        divisao: paraDivisao(gravado),
      })
      compras.set(chave, compra)
    }
    return [...compras.values()].flatMap(
      (compra) => planejarProjecoes(ParcelaEntity.maisAdiantadas(compra), []).criar,
    )
  }

  /**
   * As parcelas de uma compra avançam juntas, uma por fatura. Então há tantas
   * compras quantos forem os registros de mesmo número, e só os mais adiantados
   * projetam. Sem isso, renomear ou corrigir o valor de uma parcela criaria uma
   * segunda série. O custo: de duas compras do mesmo dia e mesmo total, se só uma
   * tiver a parcela nova gravada, aparece uma série.
   */
  private static maisAdiantadas(compra: ParcelaPrevista[]) {
    const porNumero = new Map<number, number>()
    for (const { parcela } of compra) {
      porNumero.set(parcela.numero, (porNumero.get(parcela.numero) ?? 0) + 1)
    }
    return [...compra]
      .sort((a, b) => b.parcela.numero - a.parcela.numero)
      .slice(0, Math.max(...porNumero.values()))
  }

  /** As parcelas previstas para o mês, como lançamentos. */
  static doMes(gravados: LancamentoParcelado[], mes: string): Lancamento[] {
    const porId = new Map(gravados.map((gravado) => [gravado.id, gravado]))
    return ParcelaEntity.prever(gravados)
      .filter((prevista) => prevista.mes === mes)
      .sort((a, b) => a.origem! - b.origem!)
      .map(({ origem, parcela }) => ({
        // Da origem vêm a data da compra, o valor, a categoria, a divisão e o pagador
        ...porId.get(origem!)!,
        id: `previsto-parcela-${origem}-${parcela.numero}`,
        mes,
        contaFixaId: null,
        chaveImportacao: null,
        parcelaNumero: parcela.numero,
        previsto: true,
      }))
  }
}
