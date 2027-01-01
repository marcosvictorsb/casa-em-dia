import { PercentualRepositoryForaDeTransacao } from '@domains/percentual/repository'
import type { Banco } from '@infra/database/banco'
import { repetirEmDeadlock } from '@infra/database/deadlock'
import type { Prisma } from './gerado/prisma/client'
import { diaNoMes, mesesEntre, somarMeses } from '@shared/mes'

const comMeses = { meses: { select: { mes: true } } } satisfies Prisma.ContaFixaInclude

type ContaComMeses = Prisma.ContaFixaGetPayload<{ include: typeof comMeses }>

function pendentes(conta: ContaComMeses, mesAtual: string) {
  const resolvidos = new Set(conta.meses.map(({ mes }) => mes))
  return mesesEntre(conta.mesInicio, mesAtual).filter((mes) => !resolvidos.has(mes))
}

/**
 * Trava a conta até o fim da transação. Geração e reativação da mesma conta
 * passam por aqui, uma de cada vez.
 */
async function travar(tx: Prisma.TransactionClient, casaId: number, id: number) {
  await tx.$queryRaw`SELECT id FROM contas_fixas WHERE id = ${id} FOR UPDATE`
  return tx.contaFixa.findFirstOrThrow({ where: { id, casaId }, include: comMeses })
}

function naTransacao(banco: Banco, gravar: (tx: Prisma.TransactionClient) => Promise<void>) {
  return repetirEmDeadlock(() =>
    banco.$transaction(gravar, { isolationLevel: 'ReadCommitted', maxWait: 10_000 }),
  )
}

/**
 * Cria os lançamentos que faltam das contas ativas da casa, do mês de início até
 * o mês atual. Pode ser chamada quantas vezes for, inclusive ao mesmo tempo: o
 * mês fica registrado junto com o lançamento e não é gerado de novo, mesmo que o
 * lançamento seja excluído. `casaId` vem sempre do usuário do token.
 */
export async function gerarLancamentos(
  banco: Banco,
  casaId: number,
  mesAtual: string,
  contaId?: number,
) {
  const contas = await banco.contaFixa.findMany({
    where: { casaId, id: contaId, ativa: true, mesInicio: { lte: mesAtual } },
    include: comMeses,
    orderBy: { id: 'asc' },
  })

  const percentuais = new PercentualRepositoryForaDeTransacao(banco)
  for (const { id, ...conta } of contas) {
    const meses = pendentes({ id, ...conta }, mesAtual)
    if (meses.length === 0) continue
    // Fora da transação, para contas diferentes não disputarem a mesma linha
    for (const mes of meses) {
      const percentualDono = await percentuais.doMes({ casaId }, mes)
      await percentuais.fixarComRepeticao({ casaId }, mes, percentualDono)
    }

    await naTransacao(banco, async (tx) => {
      // Relida com a trava: outro pedido pode ter gerado, editado ou desativado
      const atual = await travar(tx, casaId, id)
      if (!atual.ativa) return
      const faltam = pendentes(atual, mesAtual).filter((mes) => meses.includes(mes))
      if (faltam.length === 0) return
      await tx.contaFixaMes.createMany({
        data: faltam.map((mes) => ({ casaId, contaFixaId: id, mes })),
      })
      await tx.lancamento.createMany({
        data: faltam.map((mes) => ({
          casaId,
          contaFixaId: id,
          pagoPorId: atual.pagoPorId,
          data: diaNoMes(mes, atual.diaVencimento),
          mes,
          descricao: atual.descricao,
          categoria: atual.categoria,
          formaPagamento: atual.formaPagamento,
          valorCentavos: atual.valorCentavos,
          divisao: atual.divisao,
          parteDonoCentavos: atual.parteDonoCentavos,
          parteOutraCentavos: atual.parteOutraCentavos,
        })),
      })
    })
  }
}

/**
 * Volta a gerar a partir do mês atual. Os meses anteriores que ficaram sem
 * lançamento enquanto a conta esteve desativada são marcados como pulados.
 */
export async function reativar(banco: Banco, casaId: number, id: number, mesAtual: string) {
  await naTransacao(banco, async (tx) => {
    const conta = await travar(tx, casaId, id)
    if (conta.ativa) return
    const pulados = pendentes(conta, somarMeses(mesAtual, -1))
    await tx.contaFixaMes.createMany({
      data: pulados.map((mes) => ({ casaId, contaFixaId: id, mes })),
    })
    await tx.contaFixa.update({ where: { id }, data: { ativa: true } })
  })
}
