import type { ContaFixaComMeses } from '@domains/contas-fixas/entity'
import type { IGeracaoRepository } from '@domains/contas-fixas/interfaces'
import type { DaCasa } from '@domains/percentual/interfaces'
import { diaNoMes } from '@shared/mes'
import type { Prisma } from '../../../gerado/prisma/client'

const comMeses = { meses: { select: { mes: true } } } satisfies Prisma.ContaFixaInclude

/**
 * Geração dos lançamentos. Vale para todas as contas da casa, inclusive as que a
 * pessoa não vê: nada daqui vai para a resposta.
 */
export class GeracaoRepository implements IGeracaoRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  async ativasIniciadas({ casaId }: DaCasa, mesAtual: string, contaId?: number) {
    return this.banco.contaFixa.findMany({
      where: { casaId, id: contaId, ativa: true, mesInicio: { lte: mesAtual } },
      include: comMeses,
      orderBy: { id: 'asc' },
    })
  }

  /** Usar dentro de transação. */
  async travar({ casaId }: DaCasa, id: number) {
    await this.banco.$queryRaw`SELECT id FROM contas_fixas WHERE id = ${id} FOR UPDATE`
    return this.banco.contaFixa.findFirstOrThrow({ where: { id, casaId }, include: comMeses })
  }

  async registrarMeses({ casaId }: DaCasa, contaFixaId: number, meses: string[]) {
    await this.banco.contaFixaMes.createMany({
      data: meses.map((mes) => ({ casaId, contaFixaId, mes })),
    })
  }

  async criarLancamentos({ casaId }: DaCasa, conta: ContaFixaComMeses, meses: string[]) {
    await this.banco.lancamento.createMany({
      data: meses.map((mes) => ({
        casaId,
        contaFixaId: conta.id,
        pagoPorId: conta.pagoPorId,
        data: diaNoMes(mes, conta.diaVencimento),
        mes,
        descricao: conta.descricao,
        categoria: conta.categoria,
        formaPagamento: conta.formaPagamento,
        valorCentavos: conta.valorCentavos,
        divisao: conta.divisao,
        parteDonoCentavos: conta.parteDonoCentavos,
        parteOutraCentavos: conta.parteOutraCentavos,
      })),
    })
  }

  async ativar({ casaId }: DaCasa, id: number) {
    await this.banco.contaFixa.update({ where: { id, casaId }, data: { ativa: true } })
  }
}
