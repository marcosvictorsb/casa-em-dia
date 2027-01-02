import type { ContaDoMes } from '@domains/importacao/entity'
import type {
  IImportacaoRepository,
  ItemImportado,
  ItemVinculado,
} from '@domains/importacao/interfaces'
import { filtroDoUsuario } from '@infra/database/visibilidade'
import { colunasDaDivisao } from '@shared/gasto/divisao'
import type { UsuarioLogado } from '@shared/usuario'
import { Prisma } from '../../../gerado/prisma/client'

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

  /**
   * Primeiro os lançamentos já gerados no mês que nenhuma fatura trouxe, depois
   * as contas ativas cujo mês ainda não foi gerado. Só o que a própria pessoa
   * paga, e só consulta.
   */
  async contasDoMes({ id, casaId }: UsuarioLogado, mes: string): Promise<ContaDoMes[]> {
    const gerados = await this.banco.lancamento.findMany({
      where: { casaId, pagoPorId: id, mes, contaFixaId: { not: null }, chaveImportacao: null },
      orderBy: { id: 'asc' },
    })
    const aGerar = await this.banco.contaFixa.findMany({
      where: {
        casaId,
        pagoPorId: id,
        ativa: true,
        mesInicio: { lte: mes },
        meses: { none: { mes } },
      },
      orderBy: { id: 'asc' },
    })

    const porConta = new Map<number, Omit<ContaDoMes, 'descricaoNaFatura'>>()
    const juntar = (
      contaId: number,
      lancamentoId: number | null,
      dados: (typeof gerados)[number] | (typeof aGerar)[number],
    ) => {
      if (porConta.has(contaId)) return
      porConta.set(contaId, {
        id: contaId,
        lancamentoId,
        descricao: dados.descricao,
        categoria: dados.categoria,
        valor: dados.valorCentavos,
        divisao: dados.divisao,
        parteDonoCentavos: dados.parteDonoCentavos,
        parteOutraCentavos: dados.parteOutraCentavos,
      })
    }
    for (const lancamento of gerados) juntar(lancamento.contaFixaId!, lancamento.id, lancamento)
    for (const conta of aGerar) juntar(conta.id, null, conta)

    // Só os nomes que vieram nas faturas da própria pessoa
    const anteriores = await this.banco.lancamento.findMany({
      where: {
        casaId,
        importadoPorId: id,
        contaFixaId: { in: [...porConta.keys()] },
        descricaoNaFatura: { not: null },
      },
      select: { contaFixaId: true, descricaoNaFatura: true },
      orderBy: [{ mes: 'asc' }, { id: 'asc' }],
    })
    // Em ordem crescente: fica o do último lançamento
    const nomes = new Map(anteriores.map((a) => [a.contaFixaId, a.descricaoNaFatura]))
    return [...porConta.values()]
      .sort((a, b) => a.id - b.id)
      .map((conta) => ({ ...conta, descricaoNaFatura: nomes.get(conta.id) ?? null }))
  }

  /** A trava da conta é a mesma da geração dos meses, que não usa a da casa. */
  async travarContas({ id, casaId }: UsuarioLogado, mes: string, contaIds: number[]) {
    if (contaIds.length === 0) return
    const ids = Prisma.join(contaIds)
    await this.banco.$queryRaw`
      SELECT id FROM contas_fixas WHERE casa_id = ${casaId} AND id IN (${ids}) FOR UPDATE`
    await this.banco.$queryRaw`
      SELECT id FROM lancamentos
      WHERE casa_id = ${casaId} AND pago_por_id = ${id} AND mes = ${mes}
        AND conta_fixa_id IN (${ids})
      FOR UPDATE`
  }

  /** O cadastro da conta fixa não muda. */
  async vincular({ id, casaId }: UsuarioLogado, mes: string, itens: ItemVinculado[]) {
    for (const { chave, item, divisao, conta } of itens) {
      const daFatura = {
        data: new Date(item.data),
        valorCentavos: item.valor,
        formaPagamento: 'CARTAO' as const,
        chaveImportacao: chave,
        importadoPorId: id,
        descricaoNaFatura: item.descricao,
        ...colunasDaDivisao(divisao),
      }
      if (conta.lancamentoId !== null) {
        await this.banco.lancamento.update({
          where: { id: conta.lancamentoId, casaId, pagoPorId: id, chaveImportacao: null },
          data: daFatura,
        })
        continue
      }
      await this.banco.contaFixaMes.create({ data: { casaId, contaFixaId: conta.id, mes } })
      await this.banco.lancamento.create({
        data: {
          ...daFatura,
          casaId,
          pagoPorId: id,
          contaFixaId: conta.id,
          mes,
          descricao: conta.descricao,
          categoria: conta.categoria,
        },
      })
    }
  }
}
