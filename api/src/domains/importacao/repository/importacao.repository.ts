import type { IImportacaoRepository, ItemImportado } from '@domains/importacao/interfaces'
import { filtroDoUsuario } from '@infra/database/visibilidade'
import { colunasDaDivisao } from '@shared/gasto/divisao'
import type { UsuarioLogado } from '@shared/usuario'
import type { Prisma } from '../../../gerado/prisma/client'

/**
 * Lançamentos vistos pela importação. Toda consulta filtra pelo usuário do token.
 * Recebe a conexão normal ou a de uma transação em andamento.
 */
export class ImportacaoRepository implements IImportacaoRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  /** Só o que a própria pessoa importou: nada diz sobre a fatura da outra. */
  async chavesImportadas({ id, casaId }: UsuarioLogado, chaves: string[]) {
    const achados = await this.banco.lancamento.findMany({
      where: { casaId, importadoPorId: id, chaveImportacao: { in: chaves } },
      select: { chaveImportacao: true },
    })
    return new Set(achados.map((lancamento) => lancamento.chaveImportacao!))
  }

  /** As parcelas que a própria pessoa paga: é a fatura dela, e ela sempre as vê. */
  async parcelados({ id, casaId }: UsuarioLogado) {
    return this.banco.lancamento.findMany({
      where: { casaId, pagoPorId: id, parcelaNumero: { not: null } },
      include: { pagoPor: { select: { papel: true } } },
      orderBy: { id: 'asc' },
    })
  }

  /** Só os lançamentos que a pessoa pode ver. */
  async historico(usuario: UsuarioLogado) {
    return this.banco.lancamento.findMany({
      where: await filtroDoUsuario(this.banco, usuario),
      select: {
        data: true,
        descricao: true,
        divisao: true,
        parteDonoCentavos: true,
        parteOutraCentavos: true,
      },
    })
  }

  /** Quem importa é quem paga, no cartão. O índice único impede repetir a chave. */
  async gravar({ id, casaId }: UsuarioLogado, mes: string, itens: ItemImportado[]) {
    await this.banco.lancamento.createMany({
      data: itens.map(({ chave, item, divisao }) => ({
        casaId,
        pagoPorId: id,
        importadoPorId: id,
        chaveImportacao: chave,
        data: new Date(item.data),
        mes,
        descricao: item.descricao,
        categoria: item.categoria,
        formaPagamento: 'CARTAO' as const,
        valorCentavos: item.valor,
        parcelaNumero: item.parcela?.numero ?? null,
        parcelaTotal: item.parcela?.total ?? null,
        ...colunasDaDivisao(divisao),
      })),
    })
  }
}
